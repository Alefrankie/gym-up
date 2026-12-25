import 'fake-indexeddb/auto';
import type { RoutineExerciseDto } from '@gym-up/contracts';
import { beforeEach, expect, it } from 'vitest';
import { rowKey } from './workout-session';
import { WorkoutView } from './workout-view.svelte';

let view: WorkoutView;
const ex = () => view.snap!.exercises[0]!;
const row = (n: number) => view.row('press', n)!;

beforeEach(() => {
  const exercise: RoutineExerciseDto = {
    id: 'slot', exerciseId: 'press', exerciseName: 'Bench Press', muscleGroup: 'chest', equipment: 'barbell', type: 'weight_reps', targetSets: 3, targetReps: 10, exerciseOrder: 1,
    sets: [{ type: 'warmup', reps: 10 }, { type: 'normal', reps: 10 }, { type: 'normal', reps: 8 }],
    last: { weight: 50, reps: 12, date: new Date(Date.now() - 3 * 86_400_000).toISOString(), sets: [{ weight: 50, reps: 12 }, { weight: 50, reps: 8 }] },
  };
  view = new WorkoutView('workout');
  view.snap = {
    workoutId: 'workout', routineDayId: 'day', dayName: 'Push', exercises: [exercise], status: 'in_progress', startedAt: Date.now(), unit: 'kg',
    rows: {
      [rowKey('press', 1)]: { id: 'w', type: 'warmup', weight: 25, suggested: 25, reps: 10, completed: false },
      [rowKey('press', 2)]: { id: 'a', type: 'normal', weight: 50, reps: 12, completed: false },
      [rowKey('press', 3)]: { id: 'b', type: 'normal', weight: 50, reps: 8, completed: false },
    },
  };
});

it('offers the next weight, and taking it goes back to the planned reps', async () => {
  expect(view.stepUp(ex())).toEqual({ from: 50, to: 52.5, mastered: true });
  await view.takeStepUp(ex());
  expect([2, 3].map((n) => [row(n).weight, row(n).reps])).toEqual([[52.5, 10], [52.5, 8]]);
  expect(view.stepUp(ex())).toBeNull();
});

it('a routine that states less than was lifted last time is offered that weight, and more when it was mastered', async () => {
  ex().sets = [{ type: 'warmup', reps: 10 }, { type: 'normal', reps: 10, weight: 40 }, { type: 'normal', reps: 8, weight: 40 }];
  row(2).weight = row(3).weight = 40;
  expect(view.stepUp(ex())).toEqual({ from: 50, to: 52.5, mastered: true });
  ex().last!.sets = [{ weight: 50, reps: 9 }, { weight: 50, reps: 7 }];
  expect(view.stepUp(ex())).toEqual({ from: 50, to: 50, mastered: false });
  // Typed lower today on purpose: nothing to say.
  row(2).weight = row(3).weight = 35;
  expect(view.stepUp(ex())).toBeNull();
  row(2).weight = row(3).weight = 40;
  await view.takeStepUp(ex());
  expect([2, 3].map((n) => [row(n).weight, row(n).reps])).toEqual([[50, 12], [50, 8]]);
  expect(view.stepUp(ex())).toBeNull();
});

it('says nothing once a set is done, with another weight in the boxes or after a long break', () => {
  row(1).completed = true;
  expect(view.stepUp(ex())).not.toBeNull();
  row(2).completed = true;
  expect(view.stepUp(ex())).toBeNull();
  row(2).completed = false;
  row(2).weight = row(3).weight = 45;
  expect(view.stepUp(ex())).toBeNull();
  row(2).weight = 50;
  ex().last!.date = new Date(Date.now() - 40 * 86_400_000).toISOString();
  expect(view.stepUp(ex())).toBeNull();
});
