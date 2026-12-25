// tests/nest/api.e2e.test.ts
//
// End-to-end tests of the Nest API over real HTTP, with an in-memory SQLite database
// built from the real migrations and the real reference seed. The Worker entry point
// (src/worker.ts) only swaps the database and the hasher.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import * as schema from '@db/schema';
import { seedReferenceData } from '../../db/seed';
import type { Db } from '@/lib/db/client';
import type { PasswordHasher } from '@/lib/contexts/auth/auth.types';
import { createApp } from '../../src/nest/create-app';
import {
  sessionResponseSchema,
  startWorkoutResponseSchema,
  workoutDetailSchema,
  workoutEntrySchema,
  workoutHistoryResponseSchema,
  workoutSchema,
  todayWorkoutResponseSchema,
  userSchema,
} from '@gym-up/contracts';

// Hashing is covered by its own test; a deterministic fake keeps this suite fast.
const fakeHasher: PasswordHasher = {
  hash: async (p) => `fake$${p}`,
  verify: async (p, h) => h === `fake$${p}`,
};

let app: INestApplication;
let base: string;
let db: Db;

async function http(method: string, path: string, opts: { token?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(opts.body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
      ...opts.headers,
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, json: text ? JSON.parse(text) : undefined };
}

async function register(email: string) {
  const r = await http('POST', '/auth/register', {
    body: { email, password: 'longenough', displayName: 'Tester', routineType: 'hombre', weightUnit: 'kg' },
  });
  expect(r.status).toBe(201);
  return sessionResponseSchema.parse(r.json);
}

beforeAll(async () => {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  // The hand-written migrations hold several statements per file, which drizzle's migrator rejects;
  // exec() applies them the same way `wrangler d1 migrations apply` does.
  const dir = join(__dirname, '../../db/migrations');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    sqlite.exec(readFileSync(join(dir, file), 'utf8'));
  }
  const raw = drizzle(sqlite, { schema });
  db = raw as unknown as Db;
  await seedReferenceData(db);

  const created = await createApp({ db, hasher: fakeHasher });
  app = created.app;
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()).replace('[::1]', '127.0.0.1');
});

afterAll(async () => {
  await app.close();
});

describe('health and CORS', () => {
  it('answers /health', async () => {
    const r = await http('GET', '/health');
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true });
  });

  it('allows the Tauri origin and rejects an unknown one', async () => {
    const ok = await http('OPTIONS', '/auth/login', {
      headers: { origin: 'http://tauri.localhost', 'access-control-request-method': 'POST' },
    });
    expect(ok.headers.get('access-control-allow-origin')).toBe('http://tauri.localhost');
    const bad = await http('OPTIONS', '/auth/login', {
      headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' },
    });
    expect(bad.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('auth', () => {
  it('registers, returns a session that matches the contract, and /auth/me works', async () => {
    const session = await register('auth1@example.com');
    const me = await http('GET', '/auth/me', { token: session.token });
    expect(me.status).toBe(200);
    expect(userSchema.parse(me.json).email).toBe('auth1@example.com');
  });

  it('rejects a duplicate email with 409', async () => {
    await register('dup@example.com');
    const r = await http('POST', '/auth/register', {
      body: { email: 'dup@example.com', password: 'longenough', displayName: 'X', routineType: 'mujer' },
    });
    expect(r.status).toBe(409);
    expect(r.json.code).toBe('EmailAlreadyRegisteredError');
  });

  it('logs in with the right password and rejects the wrong one with 401', async () => {
    await register('login@example.com');
    const ok = await http('POST', '/auth/login', { body: { email: 'login@example.com', password: 'longenough' } });
    expect(ok.status).toBe(200);
    sessionResponseSchema.parse(ok.json);
    const bad = await http('POST', '/auth/login', { body: { email: 'login@example.com', password: 'wrong-password' } });
    expect(bad.status).toBe(401);
    expect(bad.json.code).toBe('InvalidCredentialsError');
  });

  it('validates bodies with the shared contract (400)', async () => {
    const r = await http('POST', '/auth/register', { body: { email: 'not-an-email', password: 'x' } });
    expect(r.status).toBe(400);
    expect(r.json.statusCode).toBe(400);
    expect(r.json.code).toBe('ValidationError');
    expect(r.json.field).toBe('email');
  });

  it('rejects missing and invalid tokens with 401, and logout revokes the session', async () => {
    expect((await http('GET', '/auth/me')).status).toBe(401);
    expect((await http('GET', '/auth/me', { token: 'nope' })).status).toBe(401);
    const s = await register('logout@example.com');
    expect((await http('POST', '/auth/logout', { token: s.token })).status).toBe(204);
    expect((await http('GET', '/auth/me', { token: s.token })).status).toBe(401);
  });
});

describe('settings (PATCH /auth/me)', () => {
  it('updates the display name, weight unit and routine type', async () => {
    const s = await register('settings@example.com');
    const r = await http('PATCH', '/auth/me', { token: s.token, body: { displayName: '  Nuevo Nombre ', weightUnit: 'lbs', routineType: 'mujer' } });
    expect(r.status).toBe(200);
    expect(userSchema.parse(r.json)).toMatchObject({ displayName: 'Nuevo Nombre', weightUnit: 'lbs', routineType: 'mujer' });
    const me = await http('GET', '/auth/me', { token: s.token });
    expect(me.json).toMatchObject({ displayName: 'Nuevo Nombre', weightUnit: 'lbs', routineType: 'mujer' });
  });

  it('rejects an empty update, an invalid unit and a missing token', async () => {
    const s = await register('settings2@example.com');
    expect((await http('PATCH', '/auth/me', { token: s.token, body: {} })).status).toBe(400);
    expect((await http('PATCH', '/auth/me', { token: s.token, body: { weightUnit: 'stone' } })).status).toBe(400);
    expect((await http('PATCH', '/auth/me', { body: { displayName: 'X' } })).status).toBe(401);
  });

  it('defaults and persists the coach tone and address form', async () => {
    const s = await register('settings3@example.com');
    const before = await http('GET', '/auth/me', { token: s.token });
    expect(before.json).toMatchObject({ coachTone: 'normal', addressForm: 'm', addressFormChosen: false });
    const r = await http('PATCH', '/auth/me', { token: s.token, body: { coachTone: 'flower', addressForm: 'f' } });
    expect(r.status).toBe(200);
    expect(userSchema.parse(r.json)).toMatchObject({ coachTone: 'flower', addressForm: 'f', addressFormChosen: true });
    const me = await http('GET', '/auth/me', { token: s.token });
    expect(me.json).toMatchObject({ coachTone: 'flower', addressForm: 'f', addressFormChosen: true });
    expect((await http('PATCH', '/auth/me', { token: s.token, body: { coachTone: 'savage' } })).status).toBe(400);
    expect((await http('PATCH', '/auth/me', { token: s.token, body: { addressForm: 'x' } })).status).toBe(400);
    // "Sin género" is gone: only as a man or as a woman.
    expect((await http('PATCH', '/auth/me', { token: s.token, body: { addressForm: 'neutral' } })).status).toBe(400);
  });
});

describe('workouts', () => {
  async function firstRoutineDayId(): Promise<string> {
    const day = await db.select().from(schema.routineDays).limit(1);
    return day[0]!.id;
  }

  it('shows today and rejects unauthenticated access', async () => {
    expect((await http('GET', '/workouts/today')).status).toBe(401);
    const s = await register('today@example.com');
    const r = await http('GET', '/workouts/today', { token: s.token });
    expect(r.status).toBe(200);
    todayWorkoutResponseSchema.parse(r.json);
  });

  it('cancels a workout in progress, idempotently, and protects finished and foreign ones', async () => {
    const owner = await register('cancel-a@example.com');
    const other = await register('cancel-b@example.com');
    const dayId = await firstRoutineDayId();
    const exercise = (await db.select().from(schema.exercises).limit(1))[0]!;

    const id = crypto.randomUUID();
    await http('POST', '/workouts', { token: owner.token, body: { id, routineDayId: dayId } });
    await http('PUT', `/workouts/${id}/sets`, {
      token: owner.token,
      body: { id: crypto.randomUUID(), exerciseId: exercise.id, setNumber: 1, reps: 10, weight: 40, weightUnit: 'kg', completed: true, notes: null },
    });

    expect((await http('DELETE', `/workouts/${id}`, { token: other.token })).status).toBe(403);
    expect((await http('DELETE', `/workouts/${id}`)).status).toBe(401);
    expect((await http('DELETE', `/workouts/${id}`, { token: owner.token })).status).toBe(204);
    expect((await http('GET', `/workouts/${id}`, { token: owner.token })).status).toBe(404);
    // replaying the queued command after it already worked
    expect((await http('DELETE', `/workouts/${id}`, { token: owner.token })).status).toBe(204);

    const done = crypto.randomUUID();
    await http('POST', '/workouts', { token: owner.token, body: { id: done, routineDayId: dayId } });
    await http('PUT', `/workouts/${done}/sets`, {
      token: owner.token,
      body: { id: crypto.randomUUID(), exerciseId: exercise.id, setNumber: 1, reps: 8, weight: 50, weightUnit: 'kg', completed: true, notes: null },
    });
    expect((await http('POST', `/workouts/${done}/complete`, { token: owner.token })).status).toBe(200);
    expect((await http('DELETE', `/workouts/${done}`, { token: owner.token })).status).toBe(409);
  });

  it('keeps one feedback item when it is sent twice, and never hands over someone else’s', async () => {
    const author = await register('fb-twice@example.com');
    const other = await register('fb-thief@example.com');
    const body = { id: crypto.randomUUID(), title: 'Sent twice', description: '', category: 'idea' };
    expect((await http('POST', '/feedback', { token: author.token, body })).json).toMatchObject({ id: body.id });
    expect((await http('POST', '/feedback', { token: author.token, body })).json).toMatchObject({ id: body.id, canDelete: true });
    expect((await http('POST', '/feedback', { token: other.token, body })).status).toBe(409);
    const list = (await http('GET', '/feedback', { token: author.token })).json as { items: { title: string }[] };
    expect(list.items.filter((i) => i.title === 'Sent twice')).toHaveLength(1);
  });

  it('lets the author or the admin delete feedback, and only the admin change its status', async () => {
    const author = await register('fb-author@example.com');
    const other = await register('fb-other@example.com');
    const admin = await register('alefrank.m@gmail.com');
    const create = (token: string) =>
      http('POST', '/feedback', { token, body: { title: 'Sent by mistake', description: '', category: 'idea' } });

    const mine = (await create(author.token)).json as { id: string; canDelete: boolean };
    expect(mine.canDelete).toBe(true);
    const list = (await http('GET', '/feedback', { token: other.token })).json as { items: { id: string; canDelete: boolean }[]; canManage: boolean };
    expect(list.canManage).toBe(false);
    expect(list.items.find((i) => i.id === mine.id)?.canDelete).toBe(false);

    expect((await http('PATCH', `/feedback/${mine.id}/status`, { token: author.token, body: { status: 'resolved' } })).status).toBe(403);
    expect((await http('PATCH', `/feedback/${mine.id}/status`, { token: admin.token, body: { status: 'resolved' } })).status).toBe(200);

    expect((await http('DELETE', `/feedback/${mine.id}`, { token: other.token })).status).toBe(403);
    expect((await http('DELETE', `/feedback/${mine.id}`, { token: author.token })).status).toBe(204);
    expect((await http('DELETE', `/feedback/${mine.id}`, { token: author.token })).status).toBe(404);

    const theirs = (await create(other.token)).json as { id: string };
    expect((await http('DELETE', `/feedback/${theirs.id}`, { token: admin.token })).status).toBe(204);
  });

  it('removes a set and moves the later sets up one number', async () => {
    const s = await register('remove-set@example.com');
    const other = await register('remove-set-other@example.com');
    const dayId = await firstRoutineDayId();
    const exercise = (await db.select().from(schema.exercises).limit(1))[0]!;
    const id = crypto.randomUUID();
    await http('POST', '/workouts', { token: s.token, body: { id, routineDayId: dayId } });
    for (const [setNumber, reps] of [[1, 10], [2, 8], [3, 6]] as const) {
      await http('PUT', `/workouts/${id}/sets`, {
        token: s.token,
        body: { id: crypto.randomUUID(), exerciseId: exercise.id, setNumber, reps, weight: 40, weightUnit: 'kg', completed: true, notes: null },
      });
    }

    expect((await http('DELETE', `/workouts/${id}/sets/${exercise.id}/2`, { token: other.token })).status).toBe(404);
    expect((await http('DELETE', `/workouts/${id}/sets/${exercise.id}/0`, { token: s.token })).status).toBe(400);
    // Inputs that used to end in a server error, which the app would send again for ever.
    const unknown = { id: crypto.randomUUID(), exerciseId: 'nope', setNumber: 1, reps: 5, weight: 10, weightUnit: 'kg' };
    expect((await http('PUT', `/workouts/${id}/sets`, { token: s.token, body: unknown })).status).toBe(404);
    expect((await http('GET', '/workouts?page=999999999999999999999', { token: s.token })).status).toBe(200);
    expect((await http('GET', '/supplements?day=2026-02-31', { token: s.token })).status).toBe(400);
    expect((await http('DELETE', `/workouts/${id}/sets/${exercise.id}/2`, { token: s.token })).status).toBe(204);

    const detail = workoutDetailSchema.parse((await http('GET', `/workouts/${id}`, { token: s.token })).json);
    expect(detail.entries.map((e) => [e.setNumber, e.reps]).sort()).toEqual([[1, 10], [2, 6]]);

    // A queued reorder can reuse an ID that the server still holds at the earlier position.
    const moved = detail.entries.find((e) => e.setNumber === 2)!;
    const body = { id: moved.id, exerciseId: exercise.id, setNumber: 3, reps: 7, weight: 60, weightUnit: 'kg', completed: true, notes: null };
    const endpoint = `/workouts/${id}/sets`;
    const first = await http('PUT', endpoint, { token: s.token, body });
    expect(first.status).toBe(200);
    const saved = workoutEntrySchema.parse(first.json);
    expect(saved.id).not.toBe(moved.id);
    const replay = await http('PUT', endpoint, { token: s.token, body });
    expect(workoutEntrySchema.parse(replay.json).id).toBe(saved.id);
    const updated = workoutDetailSchema.parse((await http('GET', `/workouts/${id}`, { token: s.token })).json);
    expect(updated.entries.map((e) => [e.setNumber, e.reps])).toEqual([[1, 10], [2, 6], [3, 7]]);
    expect((await http('POST', `/workouts/${id}/complete`, { token: s.token })).status).toBe(200);
  });

  it('runs the full flow: start, log sets idempotently, detail, complete, history', async () => {
    const s = await register('flow@example.com');
    const dayId = await firstRoutineDayId();
    const workoutId = crypto.randomUUID();

    const start = await http('POST', '/workouts', { token: s.token, body: { id: workoutId, routineDayId: dayId } });
    expect(start.status).toBe(200);
    const started = startWorkoutResponseSchema.parse(start.json);
    expect(started.kind).toBe('started');
    expect(started.workout.id).toBe(workoutId);

    // Replaying the same client id never creates a second workout (ADR-025).
    const replay = await http('POST', '/workouts', { token: s.token, body: { id: workoutId, routineDayId: dayId } });
    expect(startWorkoutResponseSchema.parse(replay.json)).toMatchObject({ kind: 'resumed', workout: { id: workoutId } });

    const exercise = (await db.select().from(schema.exercises).limit(1))[0]!;
    const setId = crypto.randomUUID();
    const setBody = { id: setId, exerciseId: exercise.id, setNumber: 1, reps: 10, weight: 60, weightUnit: 'kg', completed: true, notes: null };
    const first = await http('PUT', `/workouts/${workoutId}/sets`, { token: s.token, body: setBody });
    expect(first.status).toBe(200);
    expect(workoutEntrySchema.parse(first.json).id).toBe(setId);

    // Same set again with edited reps: still one entry.
    const second = await http('PUT', `/workouts/${workoutId}/sets`, { token: s.token, body: { ...setBody, reps: 12 } });
    expect(workoutEntrySchema.parse(second.json).reps).toBe(12);

    // Pounds are converted to kg on the way in (ADR-006).
    const lbs = await http('PUT', `/workouts/${workoutId}/sets`, {
      token: s.token,
      body: { ...setBody, id: crypto.randomUUID(), setNumber: 2, weight: 100, weightUnit: 'lbs' },
    });
    expect(workoutEntrySchema.parse(lbs.json).weight).toBeCloseTo(45.36, 1);

    const detail = workoutDetailSchema.parse((await http('GET', `/workouts/${workoutId}`, { token: s.token })).json);
    expect(detail.entries).toHaveLength(2);
    expect(detail.entries[0]!.exerciseName).toBe(exercise.name);

    const done = await http('POST', `/workouts/${workoutId}/complete`, { token: s.token });
    expect(done.status).toBe(200);
    expect(workoutSchema.parse(done.json).status).toBe('completed');

    const history = workoutHistoryResponseSchema.parse((await http('GET', '/workouts', { token: s.token })).json);
    expect(history.items.map((i) => i.id)).toContain(workoutId);
  });

  it('maps domain errors to HTTP: 400 no entries, 403 other user, 404 unknown, 400 bad set', async () => {
    const owner = await register('owner@example.com');
    const other = await register('other@example.com');
    const dayId = await firstRoutineDayId();
    const workoutId = crypto.randomUUID();
    await http('POST', '/workouts', { token: owner.token, body: { id: workoutId, routineDayId: dayId } });

    expect((await http('POST', `/workouts/${workoutId}/complete`, { token: owner.token })).status).toBe(400);
    expect((await http('POST', `/workouts/${workoutId}/complete`, { token: other.token })).status).toBe(403);
    expect((await http('GET', `/workouts/${workoutId}`, { token: other.token })).status).toBe(403);
    expect((await http('POST', `/workouts/${crypto.randomUUID()}/complete`, { token: owner.token })).status).toBe(404);

    const exercise = (await db.select().from(schema.exercises).limit(1))[0]!;
    const bad = await http('PUT', `/workouts/${workoutId}/sets`, {
      token: owner.token,
      body: { id: crypto.randomUUID(), exerciseId: exercise.id, setNumber: 1, reps: 0, weight: 10, weightUnit: 'kg' },
    });
    expect(bad.status).toBe(400);
  });

  it('rejects a start with an invalid routine day (400)', async () => {
    const s = await register('badday@example.com');
    const r = await http('POST', '/workouts', { token: s.token, body: { id: crypto.randomUUID(), routineDayId: 'does-not-exist' } });
    expect(r.status).toBe(400);
  });
});
