import 'fake-indexeddb/auto';
import { beforeEach, expect, it, vi } from 'vitest';
import { startRoutine } from './start-workout';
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

beforeEach(() => {
  sent.length = 0;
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
