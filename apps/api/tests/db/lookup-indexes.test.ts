import { afterAll, beforeAll, expect, it } from 'vitest';
import { profiles, routineDays, routines, workouts } from '@db/schema';
import type { Db } from '@/lib/db/client';
import { SqliteWorkoutRepository } from '@/lib/contexts/workout-tracking/infrastructure/sqlite/sqlite-workout.repository';
import { createTestDb, type TestDbHandle } from '../workout-tracking/test-db';

let handle: TestDbHandle;
beforeAll(() => void (handle = createTestDb()));
afterAll(() => handle.close());

it.each([
  ['workout_entries', 'workout_id'],
  ['routine_days', 'routine_id'],
  ['routine_exercises', 'routine_day_id'],
  ['progress_photos', 'user_id'],
])('%s is looked up by %s without reading the whole table', (table, column) => {
  const plan = handle.sqlite.prepare(`EXPLAIN QUERY PLAN SELECT * FROM ${table} WHERE ${column} = 'x'`).all() as { detail: string }[];
  expect(plan.map((p) => p.detail).join()).toMatch(/^SEARCH .* USING INDEX/);
});

it('shows each workout on exactly one page of the history, even on the same date', async () => {
  const [p] = await handle.db.insert(profiles).values({ email: 'a@t.com', passwordHash: 'h', displayName: 'A', routineType: 'hombre', weightUnit: 'kg' }).returning();
  await handle.db.insert(routines).values({ id: 'r', name: 'R', type: 'neutral' } as never);
  await handle.db.insert(routineDays).values({ id: 'd', routineId: 'r', dayNumber: 1, dayName: 'D', focus: '' } as never);
  const workoutDate = new Date(1_700_000_000_000);
  await handle.db.insert(workouts).values(Array.from({ length: 7 }, (_, i) => ({ id: `w${i}`, userId: p!.id, routineDayId: 'd', workoutDate })));
  const repo = new SqliteWorkoutRepository(handle.db as unknown as Db);

  const pages = await Promise.all([0, 3, 6].map((offset) => repo.getHistoryByUser(p!.id, 3, offset)));

  expect(pages.map((x) => x.length)).toEqual([3, 3, 1]);
  expect(new Set(pages.flat().map((w) => w.id)).size).toBe(7);
});
