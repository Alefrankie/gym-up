import 'fake-indexeddb/auto';
import type { RoutineExerciseDto } from '@gym-up/contracts';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('../api/client', async () => ({ ...(await import('../api/errors')), api }));
vi.mock('#lib/session', () => ({ session: { user: { weightUnit: 'kg', displayName: 'Ana' }, require: async () => true } }));
import { ApiRequestError, NetworkError } from '../api/errors';
import { idb } from './idb';
import { sync } from './sync.svelte';
import { saveSnapshot } from './workout-session';
import { WorkoutView } from './workout-view.svelte';

const press: RoutineExerciseDto = { id: 'r', exerciseId: 'press', exerciseName: 'Press', muscleGroup: 'chest', targetSets: 3, targetReps: 8, exerciseOrder: 1 };
let view: WorkoutView;
let answer: Error;

beforeEach(async () => {
  await idb.clear('outbox');
  await idb.clear('failed');
  await sync.refresh();
  api.mockReset().mockImplementation(async () => { throw answer; });
  vi.spyOn(sync, 'kick').mockResolvedValue();
  await saveSnapshot({
    workoutId: 'w', routineDayId: 'day', dayName: 'Push', exercises: [press], status: 'in_progress', unit: 'kg', startedAt: Date.now(),
    rows: {
      'press:1': { id: 'a', reps: 8, weight: 60, completed: true },
      'press:2': { id: 'b', reps: 8, weight: 60, completed: true, type: 'drop', drops: [{ id: 'd', reps: 8, weight: 45, completed: true }] },
      'press:3': { id: 'c', reps: 8, weight: 60, completed: false },
    },
  });
  view = new WorkoutView('w');
});
afterEach(() => view.destroy());
const missing = () => new ApiRequestError(404, 'gone', 'WorkoutNotFoundError');
const opened = async () => {
  await view.init(() => {});
  await vi.waitFor(() => expect(api).toHaveBeenCalled());
  await new Promise((r) => setTimeout(r, 20));
};

it('notices a workout deleted elsewhere, and sends it whole when it is kept', async () => {
  answer = missing();
  await opened();
  expect(view.gone).toBe(true);
  await view.saveAgain();
  expect(view.gone).toBe(false);
  expect((await sync.outbox.items()).map(({ command: c }) => (c.type === 'upsert-set' ? [c.set.setNumber, c.set.dropIndex] : c.type))).toEqual(['start-workout', [1, 0], [2, 0], [2, 1]]);
});

it('says nothing without signal, nor while the server has yet to hear of the workout', async () => {
  answer = new NetworkError();
  await opened();
  expect(view.gone).toBe(false);
  view.destroy();
  answer = missing();
  await sync.enqueue({ type: 'start-workout', id: 'w', routineDayId: 'day' });
  view = new WorkoutView('w');
  api.mockClear();
  await opened();
  expect(view.gone).toBe(false);
});

it('dropping a workout takes the sets the server refused with it', async () => {
  const command = { type: 'finish-workout' as const, workoutId: 'w' };
  await idb.put('failed', { seq: 1, command, createdAt: 0, attempts: 1, nextAttemptAt: 0, error: 'x', status: 404 });
  await idb.put('failed', { seq: 2, command: { ...command, workoutId: 'other' }, createdAt: 0, attempts: 1, nextAttemptAt: 0, error: 'x', status: 404 });
  await sync.outbox.dropWorkout('w');
  expect((await sync.outbox.failed()).map((f) => f.seq)).toEqual([2]);
});
