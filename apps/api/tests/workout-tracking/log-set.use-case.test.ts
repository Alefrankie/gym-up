// tests/workout-tracking/log-set.use-case.test.ts
//
// AC-2.4-01..09 (story 2.4).
//
// Covers every state of the LogSetUseCase:
//   - created (no existing entry)
//   - updated (existing entry for same set)
//   - weight conversion (kg → kg, lbs → kg)
//   - validation (reps, weight, setNumber, notes range)
//   - ownership (cross-user rejected)
//   - workout not found
//   - idempotency (same set saved twice → one entry, second call updates)

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  LogSetUseCase,
  LogSetValidationError,
  WorkoutNotFoundError,
  type LogSetInput,
} from '@/lib/contexts/workout-tracking/application/log-set.use-case';
import { WorkoutOwnershipError } from '@/lib/contexts/workout-tracking/domain/workout.repository';
import { SqliteRoutineRepository } from '@/lib/contexts/workout-tracking/infrastructure/sqlite/sqlite-routine.repository';
import { SqliteWorkoutRepository } from '@/lib/contexts/workout-tracking/infrastructure/sqlite/sqlite-workout.repository';
import { createTestDb, type TestDbHandle } from './test-db';
import {
  exercises,
  profiles,
  routineDays,
  routines,
  workouts,
} from '@db/schema';

let handle: TestDbHandle;
let useCase: LogSetUseCase;
let workoutRepo: SqliteWorkoutRepository;
let userId: string;
let otherUserId: string;
let routineDayId: string;
let exerciseId: string;

const MONDAY = new Date('2026-07-27T12:00:00Z');
const NON_EXISTENT_UUID = '00000000-0000-0000-0000-000000000000';

beforeAll(async () => {
  handle = createTestDb();
  const routineRepo = new SqliteRoutineRepository(handle.db);
  workoutRepo = new SqliteWorkoutRepository(handle.db);
  useCase = new LogSetUseCase(workoutRepo);

  const [owner] = await handle.db
    .insert(profiles)
    .values({
      email: 'owner@example.com',
      passwordHash: 'hashed_password',
      displayName: 'Owner',
      routineType: 'hombre',
      weightUnit: 'kg',
    })
    .returning();
  userId = owner.id;

  const [other] = await handle.db
    .insert(profiles)
    .values({
      email: 'other@example.com',
      passwordHash: 'hashed_password',
      displayName: 'Other',
      routineType: 'mujer',
      weightUnit: 'kg',
    })
    .returning();
  otherUserId = other.id;

  const [routine] = await handle.db
    .insert(routines)
    .values({ name: 'Test Routine', type: 'hombre' })
    .returning();
  const [day] = await handle.db
    .insert(routineDays)
    .values({ routineId: routine.id, dayNumber: 1, dayName: 'Monday', focus: 'Test' })
    .returning();
  routineDayId = day.id;

  const [ex] = await handle.db
    .insert(exercises)
    .values({ name: 'Bench Press', muscleGroup: 'chest' })
    .returning();
  exerciseId = ex.id;
});

afterAll(() => handle.close());

// Clear workouts between tests (cascades to workoutEntries). The schema
// has no DB-level unique constraint on (user_id, workout_date) — same
// situation as 2.2 — so without this cleanup, later tests would see
// workouts created by earlier tests via findByUserAndDate.
beforeEach(async () => {
  await handle.db.delete(workouts);
});

function input(overrides: Partial<LogSetInput> = {}): LogSetInput {
  return {
    userId,
    workoutId: '', // set per test
    exerciseId,
    setNumber: 1,
    reps: 10,
    weight: 60,
    weightUnit: 'kg',
    completed: false,
    notes: null,
    ...overrides,
  };
}

describe('LogSetUseCase — start path (no existing entry)', () => {
  it('creates a new entry and returns { kind: "created" } with weight in kg', async () => {
    const workout = await workoutRepo.create({
      userId,
      routineDayId,
      workoutDate: MONDAY,
      status: 'in_progress',
    });
    const result = await useCase.execute(input({ workoutId: workout.id }));
    expect(result.kind).toBe('created');
    if (result.kind !== 'created') throw new Error('expected created');
    expect(result.entry.workoutId).toBe(workout.id);
    expect(result.entry.exerciseId).toBe(exerciseId);
    expect(result.entry.setNumber).toBe(1);
    expect(result.entry.reps).toBe(10);
    expect(result.entry.weight).toBe(60);
    expect(result.entry.completed).toBe(false);
    expect(result.entry.notes).toBeNull();
  });

  it('converts weight from lbs to kg (AC-2.4-08)', async () => {
    const workout = await workoutRepo.create({
      userId,
      routineDayId,
      workoutDate: MONDAY,
      status: 'in_progress',
    });
    const result = await useCase.execute(
      input({ workoutId: workout.id, weight: 100, weightUnit: 'lbs' }),
    );
    expect(result.kind).toBe('created');
    if (result.kind !== 'created') throw new Error('expected created');
    // 100 lbs × 0.453592 = 45.3592 kg
    expect(Math.abs(result.entry.weight - 45.3592)).toBeLessThan(0.01);
  });

  it('does not convert weight when user is on kg', async () => {
    const workout = await workoutRepo.create({
      userId,
      routineDayId,
      workoutDate: MONDAY,
      status: 'in_progress',
    });
    const result = await useCase.execute(
      input({ workoutId: workout.id, weight: 60, weightUnit: 'kg' }),
    );
    expect(result.kind).toBe('created');
    if (result.kind !== 'created') throw new Error('expected created');
    expect(result.entry.weight).toBe(60);
  });
});

describe('LogSetUseCase — update path (existing entry)', () => {
  it('updates the existing entry and returns { kind: "updated" }', async () => {
    const workout = await workoutRepo.create({
      userId,
      routineDayId,
      workoutDate: MONDAY,
      status: 'in_progress',
    });
    // First call creates
    await useCase.execute(input({ workoutId: workout.id, reps: 8, weight: 50 }));
    // Second call updates
    const result = await useCase.execute(
      input({ workoutId: workout.id, reps: 12, weight: 60, completed: true }),
    );
    expect(result.kind).toBe('updated');
    if (result.kind !== 'updated') throw new Error('expected updated');
    expect(result.entry.reps).toBe(12);
    expect(result.entry.weight).toBe(60);
    expect(result.entry.completed).toBe(true);

    // Verify only one entry exists in the DB.
    const allEntries = await workoutRepo.findEntries(workout.id);
    expect(allEntries).toHaveLength(1);
  });

  it('is idempotent: same input twice yields one entry, second call returns the same id', async () => {
    const workout = await workoutRepo.create({
      userId,
      routineDayId,
      workoutDate: MONDAY,
      status: 'in_progress',
    });
    const first = await useCase.execute(input({ workoutId: workout.id }));
    const second = await useCase.execute(input({ workoutId: workout.id }));
    expect(first.kind).toBe('created');
    expect(second.kind).toBe('updated');
    if (first.kind !== 'created' || second.kind !== 'updated') {
      throw new Error('expected kinds');
    }
    expect(second.entry.id).toBe(first.entry.id);
  });

  it('stores notes when provided', async () => {
    const workout = await workoutRepo.create({
      userId,
      routineDayId,
      workoutDate: MONDAY,
      status: 'in_progress',
    });
    const result = await useCase.execute(
      input({ workoutId: workout.id, notes: 'felt good on last rep' }),
    );
    expect(result.kind).toBe('created');
    if (result.kind !== 'created') throw new Error('expected created');
    expect(result.entry.notes).toBe('felt good on last rep');
  });
});

describe('LogSetUseCase — validation', () => {
  async function newWorkout() {
    return workoutRepo.create({
      userId,
      routineDayId,
      workoutDate: MONDAY,
      status: 'in_progress',
    });
  }

  it('rejects reps < 1', async () => {
    const w = await newWorkout();
    await expect(useCase.execute(input({ workoutId: w.id, reps: 0 }))).rejects.toBeInstanceOf(
      LogSetValidationError,
    );
  });

  it('rejects reps > 100', async () => {
    const w = await newWorkout();
    await expect(useCase.execute(input({ workoutId: w.id, reps: 101 }))).rejects.toBeInstanceOf(
      LogSetValidationError,
    );
  });

  it('rejects weight < 0', async () => {
    const w = await newWorkout();
    await expect(useCase.execute(input({ workoutId: w.id, weight: -1 }))).rejects.toBeInstanceOf(
      LogSetValidationError,
    );
  });

  it('rejects weight > 500', async () => {
    const w = await newWorkout();
    await expect(useCase.execute(input({ workoutId: w.id, weight: 501 }))).rejects.toBeInstanceOf(
      LogSetValidationError,
    );
  });

  it('rejects setNumber < 1', async () => {
    const w = await newWorkout();
    await expect(useCase.execute(input({ workoutId: w.id, setNumber: 0 }))).rejects.toBeInstanceOf(
      LogSetValidationError,
    );
  });

  it('measures the limit in kg, so 600 lbs fit and 1,200 lbs do not', async () => {
    const w = await newWorkout();
    const heavy = await useCase.execute(input({ workoutId: w.id, weight: 600, weightUnit: 'lbs' }));
    expect(heavy.entry.weight).toBeCloseTo(272.155, 2);
    await expect(
      useCase.execute(input({ workoutId: w.id, weight: 1200, weightUnit: 'lbs' })),
    ).rejects.toBeInstanceOf(LogSetValidationError);
  });

  it('takes the 20 sets a plan can hold and rejects the 21st (WorkoutEntryRules.MaxSetsPerExercise)', async () => {
    const w = await newWorkout();
    expect((await useCase.execute(input({ workoutId: w.id, setNumber: 20 }))).kind).toBe('created');
    await expect(useCase.execute(input({ workoutId: w.id, setNumber: 21 }))).rejects.toBeInstanceOf(
      LogSetValidationError,
    );
  });

  it('rejects notes longer than 500 chars', async () => {
    const w = await newWorkout();
    const longNotes = 'a'.repeat(501);
    await expect(useCase.execute(input({ workoutId: w.id, notes: longNotes }))).rejects.toBeInstanceOf(
      LogSetValidationError,
    );
  });

  it('accepts notes exactly 500 chars (boundary)', async () => {
    const w = await newWorkout();
    const notes = 'a'.repeat(500);
    const result = await useCase.execute(input({ workoutId: w.id, notes }));
    expect(result.kind).toBe('created');
  });
});

describe('LogSetUseCase — ownership + not found', () => {
  it('throws WorkoutOwnershipError when userId mismatches workout owner (Cat 5/6)', async () => {
    const w = await workoutRepo.create({
      userId: otherUserId,
      routineDayId,
      workoutDate: MONDAY,
      status: 'in_progress',
    });
    await expect(useCase.execute(input({ workoutId: w.id }))).rejects.toBeInstanceOf(
      WorkoutOwnershipError,
    );
  });

  it('throws WorkoutNotFoundError when workoutId does not exist', async () => {
    await expect(
      useCase.execute(input({ workoutId: NON_EXISTENT_UUID })),
    ).rejects.toBeInstanceOf(WorkoutNotFoundError);
  });
});

describe('LogSetUseCase — drops of a drop set (DR-0033)', () => {
  const start = () => workoutRepo.create({ userId, routineDayId, workoutDate: MONDAY, status: 'in_progress' });

  it('keeps each drop as its own row under the same set number', async () => {
    const workout = await start();
    const drop = { workoutId: workout.id, setType: 'drop' as const, completed: true };
    await useCase.execute(input({ ...drop, weight: 80, reps: 8 }));
    await useCase.execute(input({ ...drop, dropIndex: 1, weight: 60, reps: 6 }));
    await useCase.execute(input({ ...drop, dropIndex: 2, weight: 40, reps: 5 }));
    const entries = await workoutRepo.findEntries(workout.id);
    expect(entries.map((e) => [e.setNumber, e.dropIndex, e.weight, e.reps])).toEqual([
      [1, 0, 80, 8],
      [1, 1, 60, 6],
      [1, 2, 40, 5],
    ]);
  });

  it('updates a drop in place when it is sent again', async () => {
    const workout = await start();
    await useCase.execute(input({ workoutId: workout.id, setType: 'drop', dropIndex: 1, reps: 6 }));
    const result = await useCase.execute(input({ workoutId: workout.id, setType: 'drop', dropIndex: 1, reps: 7 }));
    expect(result.kind).toBe('updated');
    expect(await workoutRepo.findEntries(workout.id)).toHaveLength(1);
  });

  it('rejects a drop on a set that is not a drop set', async () => {
    const workout = await start();
    await expect(
      useCase.execute(input({ workoutId: workout.id, setType: 'normal', dropIndex: 1 })),
    ).rejects.toBeInstanceOf(LogSetValidationError);
  });

  it('rejects a drop index past the limit', async () => {
    const workout = await start();
    await expect(
      useCase.execute(input({ workoutId: workout.id, setType: 'drop', dropIndex: 6 })),
    ).rejects.toBeInstanceOf(LogSetValidationError);
  });
});

describe('LogSetUseCase — per-side reps (DR-0040)', () => {
  let unilateralId: string;
  beforeAll(async () => {
    const [ex] = await handle.db
      .insert(exercises)
      .values({ name: 'Dumbbell Row', muscleGroup: 'upper_back', isUnilateral: true })
      .returning();
    unilateralId = ex.id;
  });
  const start = () => workoutRepo.create({ userId, routineDayId, workoutDate: MONDAY, status: 'in_progress' });

  it('stores both sides of a unilateral set', async () => {
    const workout = await start();
    const r = await useCase.execute(input({ workoutId: workout.id, exerciseId: unilateralId, reps: 10, repsRight: 8 }));
    expect(r.entry.reps).toBe(10);
    expect(r.entry.repsRight).toBe(8);
  });

  it('counts both sides equal when an older client sends no right side', async () => {
    const workout = await start();
    const r = await useCase.execute(input({ workoutId: workout.id, exerciseId: unilateralId, reps: 12 }));
    expect(r.entry.repsRight).toBe(12);
  });

  it('keeps a split on an edit without a right side, and follows reps when both sides were equal', async () => {
    const workout = await start();
    await useCase.execute(input({ workoutId: workout.id, exerciseId: unilateralId, reps: 10, repsRight: 8 }));
    const kept = await useCase.execute(input({ workoutId: workout.id, exerciseId: unilateralId, reps: 11 }));
    expect(kept.entry.repsRight).toBe(8);

    await useCase.execute(input({ workoutId: workout.id, exerciseId: unilateralId, setNumber: 2, reps: 10 }));
    const followed = await useCase.execute(input({ workoutId: workout.id, exerciseId: unilateralId, setNumber: 2, reps: 9 }));
    expect(followed.entry.repsRight).toBe(9);
  });

  it('drops the right side of a bilateral exercise', async () => {
    const workout = await start();
    const r = await useCase.execute(input({ workoutId: workout.id, repsRight: 8 }));
    expect(r.entry.repsRight).toBeNull();
  });

  it('accepts 0 on the right side and rejects out-of-range values', async () => {
    const workout = await start();
    const r = await useCase.execute(input({ workoutId: workout.id, exerciseId: unilateralId, reps: 6, repsRight: 0 }));
    expect(r.entry.repsRight).toBe(0);
    await expect(
      useCase.execute(input({ workoutId: workout.id, exerciseId: unilateralId, repsRight: 101 })),
    ).rejects.toBeInstanceOf(LogSetValidationError);
    await expect(
      useCase.execute(input({ workoutId: workout.id, exerciseId: unilateralId, repsRight: -1 })),
    ).rejects.toBeInstanceOf(LogSetValidationError);
  });

  it('keeps one row when the same set arrives twice at once', async () => {
    const workout = await start();
    const id = crypto.randomUUID();
    const same = input({ workoutId: workout.id, id, reps: 9, weight: 60, completed: true });
    await Promise.all([useCase.execute(same), useCase.execute(same), useCase.execute({ ...same, id: crypto.randomUUID() })]);
    const rows = await workoutRepo.findEntries(workout.id);
    expect(rows.map((r) => [r.setNumber, r.reps, r.weight, r.completed])).toEqual([[same.setNumber, 9, 60, true]]);
  });

  it('counts both sides in the history volume and leaves bilateral sets as reps × weight', async () => {
    const workout = await start();
    await useCase.execute(input({ workoutId: workout.id, exerciseId: unilateralId, reps: 10, repsRight: 8, weight: 20, completed: true }));
    await useCase.execute(input({ workoutId: workout.id, reps: 5, weight: 100, completed: true }));
    const history = await workoutRepo.getHistoryByUser(userId, 10, 0);
    const row = history.find((h) => h.id === workout.id);
    expect(row?.totalVolume).toBe((10 + 8) * 20 + 5 * 100);
    expect(row?.totalReps).toBe(10 + 8 + 5);
  });
});

describe('LogSetUseCase — sets done by time (DR-0016)', () => {
  let plankId: string;
  beforeAll(async () => {
    const [ex] = await handle.db.insert(exercises).values({ name: 'Plank', muscleGroup: 'abdominals', exerciseType: 'duration' }).returning();
    plankId = ex!.id;
  });
  const start = () => workoutRepo.create({ userId, routineDayId, workoutDate: MONDAY, status: 'in_progress' });

  it('stores the time, and an older client that does not send it does not erase it', async () => {
    const workout = await start();
    const hold = input({ workoutId: workout.id, exerciseId: plankId, reps: 1, weight: 0, completed: true });
    expect((await useCase.execute({ ...hold, durationSeconds: 95 })).entry.durationSeconds).toBe(95);
    expect((await useCase.execute(hold)).entry.durationSeconds).toBe(95);
    const row = (await workoutRepo.getHistoryByUser(userId, 10, 0)).find((h) => h.id === workout.id);
    expect(row?.totalReps).toBe(0);
  });

  it('drops a time sent for an exercise counted in reps', async () => {
    const workout = await start();
    expect((await useCase.execute(input({ workoutId: workout.id, durationSeconds: 30 }))).entry.durationSeconds).toBeNull();
  });

  it('stores the distance of cardio, keeps it for an older client, and clears it when asked', async () => {
    const [run] = await handle.db.insert(exercises).values({ name: 'Treadmill test', muscleGroup: 'cardio', exerciseType: 'distance_duration' }).returning();
    const workout = await start();
    const set = input({ workoutId: workout.id, exerciseId: run!.id, reps: 1, weight: 0, completed: true, durationSeconds: 1800 });
    expect((await useCase.execute({ ...set, distanceM: 5200 })).entry.distanceM).toBe(5200);
    expect((await useCase.execute(set)).entry.distanceM).toBe(5200);
    expect((await workoutRepo.getEntriesWithExercises(workout.id))[0]?.distanceM).toBe(5200);
    expect((await useCase.execute({ ...set, distanceM: null })).entry.distanceM).toBeNull();
    for (const distanceM of [0, 200_001, Number.NaN]) {
      await expect(useCase.execute({ ...set, distanceM })).rejects.toBeInstanceOf(LogSetValidationError);
    }
  });

  it('drops a distance sent for an exercise without one', async () => {
    const workout = await start();
    expect((await useCase.execute(input({ workoutId: workout.id, exerciseId: plankId, durationSeconds: 60, distanceM: 900 }))).entry.distanceM).toBeNull();
  });

  it('refuses a time out of range', async () => {
    const workout = await start();
    for (const durationSeconds of [0, 1.5, 14_401]) {
      await expect(useCase.execute(input({ workoutId: workout.id, exerciseId: plankId, durationSeconds }))).rejects.toBeInstanceOf(LogSetValidationError);
    }
  });
});
