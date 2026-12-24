import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from '@db/schema';
import { exercises, profiles, workouts } from '@db/schema';
import { SqliteProgramRepository } from '@/lib/contexts/routines/infrastructure/sqlite/sqlite-program.repository';
import { InvalidProgramError, type NewProgramRoutine } from '@/lib/contexts/routines/domain/program.repository';
import { seedReferenceData } from '../../db/seed';
import type { Db } from '@/lib/db/client';
import { createTestDb, type TestDbHandle } from '../workout-tracking/test-db';

describe('SqliteProgramRepository.replaceRoutines', () => {
  let handle: TestDbHandle;
  let repo: SqliteProgramRepository;
  let ownerId: string;
  let exerciseIds: string[];

  beforeEach(async () => {
    handle = createTestDb();
    // The catalog reaches D1 as a .sql file, so its long inserts are not held to the parameter limit.
    await seedReferenceData(drizzle(handle.sqlite, { schema }) as unknown as Db);
    const [p] = await handle.db
      .insert(profiles)
      .values({ email: 'p@test.com', passwordHash: 'h', displayName: 'P', routineType: 'hombre', weightUnit: 'kg' })
      .returning();
    ownerId = p!.id;
    exerciseIds = (await handle.db.select({ id: exercises.id }).from(exercises)).map((e) => e.id);
    repo = new SqliteProgramRepository(handle.db as unknown as Db);
    await repo.createProgram({ id: 'prog', ownerId, name: 'P', type: 'neutral', description: null, sourceTemplateId: null, level: null, goal: null } as never);
  });
  afterEach(() => handle.close());

  const day = (id: string, exerciseIdsOfDay: string[]): NewProgramRoutine => ({
    id, name: id, focus: '', notes: null, weekdays: [1, 3],
    slots: exerciseIdsOfDay.map((exerciseId, i) => ({
      id: `${id}-${i}`, exerciseId, targetSets: 3, targetReps: 10, warmupSets: 0, restSeconds: null, notes: null, setPlan: null,
    })),
  });

  it('saves and reads the largest program allowed, with more than 100 different exercises', async () => {
    const days = Array.from({ length: 14 }, (_, i) => day(`d${i}`, exerciseIds.slice(i * 12, i * 12 + 30)));
    await repo.replaceRoutines('prog', days);

    const tree = await repo.findTree('prog');
    expect(tree?.routines.map((r) => r.slots.length)).toEqual(days.map(() => 30));
    expect((await repo.exerciseIdsThatExist(exerciseIds)).size).toBe(exerciseIds.length);
    expect((await repo.lastPerformance(ownerId, exerciseIds, new Date())).size).toBe(0);
  });

  it('keeps the program whole when a save fails halfway', async () => {
    await repo.replaceRoutines('prog', [day('a', exerciseIds.slice(0, 3)), day('b', exerciseIds.slice(3, 5))]);

    await expect(repo.replaceRoutines('prog', [day('a', []), day('b', ['no-such-exercise'])])).rejects.toThrow();

    expect((await repo.findTree('prog'))?.routines.map((r) => r.slots.length)).toEqual([3, 2]);
  });

  it('refuses to remove a day that has workouts, and changes nothing else', async () => {
    await repo.replaceRoutines('prog', [day('a', exerciseIds.slice(0, 1)), day('b', [])]);
    await handle.db.insert(workouts).values({ userId: ownerId, routineDayId: 'a', workoutDate: new Date() } as never);

    await expect(repo.replaceRoutines('prog', [{ ...day('b', []), name: 'New name' }])).rejects.toThrow(InvalidProgramError);

    expect((await repo.findTree('prog'))?.routines.map((r) => r.day.dayName)).toEqual(['a', 'b']);
  });

  it('refuses the days and exercises of another program, and leaves that program as it was', async () => {
    await repo.replaceRoutines('prog', [day('a', exerciseIds.slice(0, 2))]);
    await repo.createProgram({ id: 'mine', ownerId, name: 'M', type: 'neutral', description: null, sourceTemplateId: null, level: null, goal: null } as never);
    const before = await repo.findTree('prog');

    await expect(repo.replaceRoutines('mine', [day('a', [])])).rejects.toThrow(InvalidProgramError);
    const stolen = { ...day('b', exerciseIds.slice(0, 1)), slots: day('a', exerciseIds.slice(0, 1)).slots };
    await expect(repo.replaceRoutines('mine', [stolen])).rejects.toThrow(InvalidProgramError);

    expect(await repo.findTree('prog')).toEqual(before);
    expect((await repo.findTree('mine'))?.routines).toEqual([]);
  });
});
