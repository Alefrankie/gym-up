import 'fake-indexeddb/auto';
import type { RoutineExerciseDto } from '@gym-up/contracts';
import { expect, it, vi } from 'vitest';
import { saveSnapshot } from './workout-session';

vi.mock('#lib/session', () => ({ session: { require: async () => true, user: { displayName: 'Ana', weightUnit: 'kg' } } }));
const { WorkoutView } = await import('./workout-view.svelte');
const { restTimer } = await import('./rest.svelte');

const plan = (extra: Partial<RoutineExerciseDto>): RoutineExerciseDto =>
  ({
    id: 'r', exerciseId: 'squat', exerciseName: 'Squat', muscleGroup: 'quadriceps', equipment: 'barbell', type: 'weight_reps', targetSets: 3, targetReps: 5, exerciseOrder: 0,
    sets: [{ reps: 8, type: 'warmup' }, { reps: 4, type: 'warmup' }, { reps: 5, type: 'normal' }],
    ...extra,
  }) as RoutineExerciseDto;

async function opened(id: string, ex: RoutineExerciseDto) {
  await saveSnapshot({ workoutId: id, routineDayId: 'd', dayName: 'D', exercises: [ex], rows: {}, status: 'in_progress', unit: 'kg', startedAt: 0 });
  const view = new WorkoutView(id);
  void view.init(() => {});
  await vi.waitFor(() => expect(view.row('squat', 3)).toBeDefined());
  return [1, 2, 3].map((n) => [view.row('squat', n)!.weight, view.row('squat', n)!.reps]);
}

it('a planned warm-up starts on the way to the weight of last time, with the reps of the plan', async () => {
  expect(await opened('plan-last', plan({ last: { weight: 100, reps: 5, sets: [{ weight: 100, reps: 5 }] } as RoutineExerciseDto['last'] }))).toEqual([[50, 8], [70, 4], [100, 5]]);
});

it('a weight written in the plan wins, and with nothing known it stays empty', async () => {
  const sets = [{ reps: 8, type: 'warmup' as const, weight: 30 }, { reps: 4, type: 'warmup' as const }, { reps: 5, type: 'normal' as const, weight: 80 }];
  expect(await opened('plan-written', plan({ sets }))).toEqual([[30, 8], [55, 4], [80, 5]]);
  expect(await opened('plan-new', plan({}))).toEqual([[0, 8], [0, 4], [0, 5]]);
});

it('warm-ups follow the working weight until someone types over one', async () => {
  const ex = plan({});
  await saveSnapshot({ workoutId: 'follow', routineDayId: 'd', dayName: 'D', exercises: [ex], rows: {}, status: 'in_progress', unit: 'kg', startedAt: 0 });
  const view = new WorkoutView('follow');
  void view.init(() => {});
  await vi.waitFor(() => expect(view.row('squat', 3)).toBeDefined());
  const type = (n: number, weight: number) => {
    view.row('squat', n)!.weight = weight;
    view.weightChanged(ex, n);
    return [1, 2, 3].map((k) => view.row('squat', k)!.weight);
  };
  expect(type(3, 60)).toEqual([30, 40, 60]);
  expect(type(3, 100)).toEqual([50, 70, 100]);
  expect(type(1, 40)).toEqual([40, 70, 100]);
  expect(type(3, 120)).toEqual([40, 82.5, 120]);
  view.row('squat', 2)!.completed = true;
  expect(type(3, 140)).toEqual([40, 82.5, 140]);
});

it('rests less between warm-ups, and the full time before the first working set', async () => {
  const ex = plan({ restSeconds: 180 });
  await saveSnapshot({ workoutId: 'rest', routineDayId: 'd', dayName: 'D', exercises: [ex], rows: {}, status: 'in_progress', unit: 'kg', startedAt: 0 });
  const view = new WorkoutView('rest');
  void view.init(() => {});
  await vi.waitFor(() => expect(view.row('squat', 3)).toBeDefined());
  const start = vi.spyOn(restTimer, 'start').mockImplementation(() => {});
  for (const n of [1, 2, 3]) await view.commit('squat', n, true);
  expect(start.mock.calls.map(([seconds]) => seconds)).toEqual([60, 180, 180]);
  start.mockRestore();
});
