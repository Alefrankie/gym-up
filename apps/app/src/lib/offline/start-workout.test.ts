import 'fake-indexeddb/auto';
import { beforeEach, expect, it, vi } from 'vitest';
import { FREE_SESSION_DAY_ID } from '@gym-up/contracts';
import { NetworkError } from '../api/errors';
import { clearCache } from './cache';
import { kv } from './idb';
import { beginWorkout, cancelWorkoutById, startFreeSession, startRoutine } from './start-workout';
import { sync } from './sync.svelte';
import { getActiveWorkoutId, loadSnapshot, rowKey, saveSnapshot, setActiveWorkoutId } from './workout-session';

const api = vi.hoisted(() => vi.fn());
vi.mock('../api/client', async (real) => ({ ...(await real<object>()), api }));

const DAY = 86_400_000;
const sent: { type: string }[] = [];

async function leave(startedAt: number, completed: boolean, routineDayId = 'push') {
  await saveSnapshot({
    workoutId: 'old', routineDayId, dayName: 'Push', status: 'in_progress', startedAt, unit: 'kg',
    exercises: [{ id: 's', exerciseId: 'press', exerciseName: 'Bench Press', muscleGroup: 'chest', targetSets: 1, targetReps: 10, exerciseOrder: 1 } as never],
    rows: { [rowKey('press', 1)]: { id: 'a', weight: 50, reps: 10, completed, doneAt: completed ? startedAt + 20 * 60_000 : undefined } },
  });
  await setActiveWorkoutId('old');
}

beforeEach(async () => {
  sent.length = 0;
  await clearCache();
  await setActiveWorkoutId(null);
  vi.spyOn(sync, 'enqueue').mockImplementation(async (c) => void sent.push(c));
  vi.spyOn(sync, 'cancelWorkout').mockImplementation(async () => void sent.push({ type: 'cancel' }));
  api.mockReset().mockImplementation(async (path: string) => ({
    kind: 'workout_day', routineDay: { id: path.split('/').pop(), dayName: 'Legs' }, exercises: [], existingWorkoutId: null, workoutStatus: 'not_started', weightUnit: 'kg',
  }));
});

it('starting another routine saves the one left with sets, with the time it really took', async () => {
  const startedAt = Date.now() - 4 * DAY;
  await leave(startedAt, true);
  const ask = vi.fn(async () => true);
  const out = await startRoutine('legs', ask);
  expect(ask).toHaveBeenCalledWith('Push', 1);
  expect(sent.map((c) => c.type)).toEqual(['finish-workout', 'start-workout']);
  expect(sent[0]).toMatchObject({ workoutId: 'old', durationSeconds: 25 * 60 });
  const old = (await loadSnapshot('old'))!;
  expect([old.status, old.startedAt, old.endedAt]).toEqual(['completed', startedAt, startedAt + 25 * 60_000]);
  expect(out).toEqual({ kind: 'started', workoutId: await getActiveWorkoutId() });
  expect(await getActiveWorkoutId()).not.toBe('old');
});

it('an empty one is dropped, and saying no touches nothing', async () => {
  await leave(Date.now() - 4 * DAY, false);
  expect(await startRoutine('legs', async () => false)).toEqual({ kind: 'declined' });
  expect(sent).toEqual([]);
  await startRoutine('legs', async () => true);
  expect(sent.map((c) => c.type)).toEqual(['cancel', 'start-workout']);
});

it('with no signal the one under way stays open', async () => {
  await leave(Date.now() - 4 * DAY, true);
  api.mockRejectedValue(new Error('offline'));
  await expect(startRoutine('legs', async () => true)).rejects.toThrow();
  expect((await loadSnapshot('old'))!.status).toBe('in_progress');
  expect(sent).toEqual([]);
});

it('the same routine goes on today, and is a new workout days later', async () => {
  const ask = vi.fn(async () => true);
  await leave(Date.now() - 60_000, true);
  expect(await startRoutine('push', ask)).toEqual({ kind: 'started', workoutId: 'old' });
  expect(ask).not.toHaveBeenCalled();
  await leave(Date.now() - 7 * DAY, true);
  const out = await startRoutine('push', ask);
  expect(ask).toHaveBeenCalledOnce();
  expect(out).not.toMatchObject({ workoutId: 'old' });
});

it('starts a cached routine with no signal', async () => {
  const routine = {
    kind: 'workout_day' as const,
    routineDay: { id: 'legs', dayNumber: 2, dayName: 'Legs', focus: 'Legs' },
    exercises: [],
    existingWorkoutId: null,
    workoutStatus: 'not_started' as const,
    weightUnit: 'kg' as const,
    dayNumber: 2,
  };
  await kv.set('cache:/workouts/routine/legs', { data: routine, at: Date.now() });
  api.mockRejectedValue(new NetworkError());
  const out = await startRoutine('legs', async () => true);
  expect(out.kind).toBe('started');
  expect(sent.map((c) => c.type)).toEqual(['start-workout']);
});

it('cancelling a workout clears its routine cache and never reopens the discarded id', async () => {
  await leave(Date.now() - 60_000, false, 'push');
  const staleRoutine = {
    kind: 'workout_day' as const,
    routineDay: { id: 'push', dayNumber: 1, dayName: 'Push', focus: 'Push' },
    exercises: [],
    existingWorkoutId: 'old',
    workoutStatus: 'in_progress' as const,
    weightUnit: 'kg' as const,
    dayNumber: 1,
  };
  await kv.set('cache:/workouts/routine/push', { data: staleRoutine, at: Date.now() });
  await cancelWorkoutById('old');
  const cached = await kv.get<{ data: { existingWorkoutId: string | null; workoutStatus: string } }>('cache:/workouts/routine/push');
  expect(cached?.data.existingWorkoutId).toBeNull();
  expect(cached?.data.workoutStatus).toBe('not_started');
  const freshId = await beginWorkout(staleRoutine);
  expect(freshId).not.toBe('old');
  expect(sent.map((c) => c.type)).toEqual(['cancel', 'start-workout']);
});

it('starts a free session offline without calling the server and resumes it the same day', async () => {
  api.mockRejectedValue(new NetworkError());
  const ask = vi.fn(async () => true);
  const first = await startFreeSession(ask, 'lbs');
  expect(first.kind).toBe('started');
  if (first.kind !== 'started') throw new Error('expected started');
  const snap = await loadSnapshot(first.workoutId);
  expect(snap).toMatchObject({ routineDayId: FREE_SESSION_DAY_ID, dayName: 'Sesión libre', exercises: [], unit: 'lbs', status: 'in_progress' });
  expect(sent.map((c) => c.type)).toEqual(['start-workout']);
  expect(api).not.toHaveBeenCalled();

  const again = await startFreeSession(ask, 'lbs');
  expect(again).toEqual({ kind: 'started', workoutId: first.workoutId });
  expect(ask).not.toHaveBeenCalled();
});
