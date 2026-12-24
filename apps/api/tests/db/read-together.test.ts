import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { exercises, routineExercises } from '@db/schema';
import { readTogether } from '@/lib/db/write';
import type { Db } from '@/lib/db/client';
import { createTestDb, type TestDbHandle } from '../workout-tracking/test-db';

let handle: TestDbHandle;
let db: Db;
beforeAll(async () => {
  handle = createTestDb();
  db = handle.db as unknown as Db;
  await db.insert(exercises).values({ id: 'e', name: 'Squat', muscleGroup: 'legs' } as never);
});
afterAll(() => handle.close());

it('gives the rows of each query, in order', async () => {
  const [all, slots] = await readTogether(db, [db.select().from(exercises), db.select().from(routineExercises)]);
  expect(all.map((e) => e.name)).toEqual(['Squat']);
  expect(slots).toEqual([]);
});

it('refuses a query with two columns of the same name, which D1 would mix', async () => {
  const joined = db
    .select({ slot: routineExercises, exercise: exercises })
    .from(routineExercises)
    .innerJoin(exercises, eq(routineExercises.exerciseId, exercises.id));
  await expect(readTogether(db, [joined])).rejects.toThrow('"id"');
});
