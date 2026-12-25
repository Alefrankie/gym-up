import 'fake-indexeddb/auto';
import type { RoutineExerciseDto } from '@gym-up/contracts';
import { expect, it, vi } from 'vitest';
import { loadSnapshot, rowKey, saveSnapshot } from './workout-session';

const served = vi.hoisted(() => ({ detail: null as unknown }));
vi.mock('#lib/session', () => ({ session: { require: async () => true, user: { displayName: 'Ana', weightUnit: 'kg' } } }));
vi.mock('#lib/api/client', async (real) => ({
  ...(await real<object>()),
  api: async (path: string) => {
    if (served.detail && path.startsWith('/workouts/')) return served.detail;
    throw new Error('offline');
  },
}));
const { WorkoutView } = await import('./workout-view.svelte');

const ex = { id: 'r', exerciseId: 'squat', exerciseName: 'Squat', muscleGroup: 'quadriceps', equipment: 'barbell', type: 'weight_reps', targetSets: 1, targetReps: 5, exerciseOrder: 0, sets: [{ reps: 5, type: 'drop', weight: 100 }] } as unknown as RoutineExerciseDto;

async function opened(id: string) {
  await saveSnapshot({ workoutId: id, routineDayId: 'd', dayName: 'D', exercises: [ex], rows: {}, status: 'in_progress', unit: 'kg', startedAt: 0 });
  const view = new WorkoutView(id);
  void view.init(() => {});
  await vi.waitFor(() => expect(view.row('squat', 1)).toBeDefined());
  return view;
}

it('the first drop of a set is seen at once, and saved', async () => {
  const view = await opened('drop-own');
  await view.addDrop(ex, 1);
  expect(view.row('squat', 1)!.drops!.map((d) => d.weight)).toEqual([75]);
  await view.addDrop(ex, 1);
  expect(view.row('squat', 1)!.drops).toHaveLength(2);
  expect((await loadSnapshot('drop-own'))!.rows[rowKey('squat', 1)]!.drops).toHaveLength(2);
});

it('the first drop done on another device is seen too', async () => {
  const entry = { exerciseId: 'squat', exerciseName: 'Squat', setNumber: 1, reps: 5, repsRight: null, completed: true, setType: 'drop', bodyWeightKgAtSet: null, durationSeconds: null, distanceM: null };
  served.detail = {
    workout: { id: 'drop-other', routineDayId: 'd', status: 'in_progress', startedAt: new Date().toISOString(), completedAt: null, workoutDate: new Date().toISOString().slice(0, 10) },
    entries: [{ ...entry, id: 'a', dropIndex: 0, weight: 100 }, { ...entry, id: 'b', dropIndex: 1, weight: 75 }],
  };
  const view = await opened('drop-other');
  await vi.waitFor(() => expect(view.row('squat', 1)!.drops?.map((d) => d.weight)).toEqual([75]));
});
