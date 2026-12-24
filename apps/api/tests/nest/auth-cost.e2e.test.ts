import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import type { INestApplication } from '@nestjs/common';
import * as schema from '@db/schema';
import type { Db } from '@/lib/db/client';
import { createApp } from '../../src/nest/create-app';
import { createTestDb, type TestDbHandle } from '../workout-tracking/test-db';

/** Each statement is a trip to D1 that every request waits for before its own work starts. */
describe('what a signed-in request costs before its own work', () => {
  let handle: TestDbHandle;
  let app: INestApplication;
  let base: string;
  let token: string;
  let queries: string[] = [];
  const me = () => fetch(`${base}/auth/me`, { headers: { authorization: `Bearer ${token}` } });

  beforeAll(async () => {
    handle = createTestDb();
    const db = drizzle(handle.sqlite, { schema, logger: { logQuery: (q) => void queries.push(q) } }) as unknown as Db;
    const hasher = { hash: async (p: string) => p, verify: async (p: string, h: string) => p === h };
    ({ app } = await createApp({ db, hasher }));
    await app.listen(0, '127.0.0.1');
    base = (await app.getUrl()).replace('[::1]', '127.0.0.1');
    const res = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'cost@test.com', password: 'longenough1', displayName: 'C', routineType: 'hombre', weightUnit: 'kg' }),
    });
    token = ((await res.json()) as { token: string }).token;
  });
  afterAll(async () => {
    await app.close();
    handle.close();
  });
  beforeEach(() => (queries = []));

  it('records the visit on the first request, and then takes a single query', async () => {
    expect((await me()).status).toBe(200);
    expect(queries.filter((q) => /^update/i.test(q))).toHaveLength(1);

    queries = [];
    expect((await me()).status).toBe(200);
    expect(queries).toHaveLength(1);
  });

  it('records the visit again when the last one is old', async () => {
    handle.sqlite.prepare('update profiles set last_access_at = 1000').run();
    await me();
    expect(queries.filter((q) => /^update/i.test(q))).toHaveLength(1);
  });

  it('refuses an expired session and a deleted profile', async () => {
    handle.sqlite.prepare('update profiles set deleted_at = 1').run();
    expect((await me()).status).toBe(401);
    handle.sqlite.prepare('update profiles set deleted_at = null').run();
    expect((await me()).status).toBe(200);
    handle.sqlite.prepare('update sessions set expires_at = 1').run();
    expect((await me()).status).toBe(401);
  });
});
