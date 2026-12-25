import 'fake-indexeddb/auto';
import type { RoutineExerciseDto } from '@gym-up/contracts';
import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('../api/client', async () => ({ ...(await import('../api/errors')), api: vi.fn(async () => { throw new (await import('../api/errors')).NetworkError(); }) }));
vi.mock('#lib/session', () => ({ session: { user: { weightUnit: 'kg', displayName: 'Ana' }, require: async () => true } }));
import { sync } from './sync.svelte';
import { WorkoutView } from './workout-view.svelte';

const run: RoutineExerciseDto = { id: 'r1', exerciseId: 'run', exerciseName: 'Treadmill', muscleGroup: 'cardio', type: 'distance_duration', targetSets: 1, targetReps: 1, exerciseOrder: 1 };
const bench: RoutineExerciseDto = { id: 'r2', exerciseId: 'bench', exerciseName: 'Bench', muscleGroup: 'chest', type: 'weight_reps', targetSets: 1, targetReps: 5, exerciseOrder: 2 };
let sent: Record<string, unknown>[] = [];
let view: WorkoutView;

beforeEach(() => {
  sent = [];
  vi.spyOn(sync, 'enqueue').mockImplementation(async (c) => void sent.push((c as { set: Record<string, unknown> }).set));
  view = new WorkoutView('w');
  view.snap = {
    workoutId: 'w', routineDayId: 'd', dayName: 'Cardio', exercises: [run, bench], status: 'in_progress', unit: 'kg', startedAt: Date.now(),
    rows: { 'run:1': { id: 'a', reps: 1, seconds: 1800, distanceM: 5200, weight: 0, completed: false }, 'bench:1': { id: 'b', reps: 5, weight: 60, completed: false } },
  };
});

it('sends the distance of cardio, and says so when it was cleared', async () => {
  await view.commit('run', 1, true);
  expect(sent.at(-1)).toMatchObject({ durationSeconds: 1800, distanceM: 5200 });
  view.row('run', 1)!.distanceM = undefined;
  await view.edited('run', 1);
  expect(sent.at(-1)).toMatchObject({ distanceM: null });
  await view.commit('bench', 1, true);
  expect(sent.at(-1)).not.toHaveProperty('distanceM');
});

it('starts the next set from the same distance and lists it when done', async () => {
  await view.addSet(run);
  expect(view.row('run', 2)?.distanceM).toBe(5200);
  await view.commit('run', 1, true);
  expect(view.doneSets(run)).toMatchObject([{ seconds: 1800, distanceM: 5200 }]);
  // The set still to do does not count.
  expect(view.totalDistanceM).toBe(5200);
});
