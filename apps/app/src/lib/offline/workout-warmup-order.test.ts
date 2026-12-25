import 'fake-indexeddb/auto';
import type { RoutineExerciseDto } from '@gym-up/contracts';
import { expect, it } from 'vitest';
import { loadSnapshot, type WorkoutSnapshot } from './workout-session';
import { WorkoutView } from './workout-view.svelte';

const exercise: RoutineExerciseDto = {
  id: 'routine-press',
  exerciseId: 'press',
  exerciseName: 'Press',
  muscleGroup: 'chest',
  targetSets: 3,
  targetReps: 10,
  exerciseOrder: 0,
};

function makeView(id: string, rows: WorkoutSnapshot['rows']): WorkoutView {
  const view = new WorkoutView(id);
  view.snap = {
    workoutId: id,
    routineDayId: 'day',
    dayName: 'Training',
    exercises: [exercise],
    rows,
    status: 'in_progress',
    unit: 'kg',
    startedAt: 0,
  };
  return view;
}

it('inserts a warmup set before existing working sets and preserves display numbering', async () => {
  const id = 'warmup-insert-first';
  const view = makeView(id, {
    'press:1': { id: 'w1', weight: 80, reps: 8, completed: false },
    'press:2': { id: 'w2', weight: 80, reps: 8, completed: false },
    'press:3': { id: 'w3', weight: 80, reps: 8, completed: false },
  });

  await view.addSet(exercise, 'warmup');

  expect(view.setNumbers(exercise)).toEqual([1, 2, 3, 4]);
  // Half of the working weight, not the working weight itself.
  expect(view.row('press', 1)).toMatchObject({ type: 'warmup', weight: 40, reps: 10 });
  expect(view.row('press', 2)).toMatchObject({ id: 'w1', weight: 80, reps: 8 });
  expect(view.row('press', 3)).toMatchObject({ id: 'w2', weight: 80, reps: 8 });
  expect(view.row('press', 4)).toMatchObject({ id: 'w3', weight: 80, reps: 8 });
  expect(view.displaySetNumber(exercise, 2)).toBe(1);
  expect(view.displaySetNumber(exercise, 3)).toBe(2);
  expect(view.displaySetNumber(exercise, 4)).toBe(3);

  const saved = await loadSnapshot(id);
  expect(saved?.rows['press:1']?.type).toBe('warmup');
  expect(saved?.rows['press:2']?.id).toBe('w1');
});

it('inserts a subsequent warmup after existing warmups, a step closer to the working weight', async () => {
  const id = 'warmup-insert-after-existing';
  const view = makeView(id, {
    'press:1': { id: 'wu1', weight: 20, reps: 12, completed: false, type: 'warmup' },
    'press:2': { id: 'w1', weight: 80, reps: 8, completed: false },
    'press:3': { id: 'w2', weight: 80, reps: 8, completed: false },
  });

  await view.addSet(exercise, 'warmup');

  expect(view.row('press', 1)).toMatchObject({ id: 'wu1', type: 'warmup', weight: 20, reps: 12 });
  expect(view.row('press', 2)).toMatchObject({ type: 'warmup', weight: 55, reps: 6 });
  expect(view.row('press', 3)).toMatchObject({ id: 'w1', weight: 80, reps: 8 });
  expect(view.row('press', 4)).toMatchObject({ id: 'w2', weight: 80, reps: 8 });
});

it('still appends normal and drop sets at the end', async () => {
  const id = 'warmup-append-working';
  const view = makeView(id, {
    'press:1': { id: 'wu1', weight: 20, reps: 12, completed: false, type: 'warmup' },
    'press:2': { id: 'w1', weight: 80, reps: 8, completed: false },
    'press:3': { id: 'w2', weight: 80, reps: 8, completed: false },
  });

  await view.addSet(exercise, 'normal');
  await view.addSet(exercise, 'drop');

  expect(view.row('press', 1)?.id).toBe('wu1');
  expect(view.row('press', 2)?.id).toBe('w1');
  expect(view.row('press', 3)?.id).toBe('w2');
  expect(view.row('press', 4)?.type).toBeUndefined();
  expect(view.row('press', 5)?.type).toBe('drop');
});

it('moves a working set retyped to warmup before working sets', async () => {
  const id = 'warmup-retype-to-warmup';
  const view = makeView(id, {
    'press:1': { id: 'w1', weight: 80, reps: 8, completed: false },
    'press:2': { id: 'w2', weight: 80, reps: 8, completed: false },
    'press:3': { id: 'w3', weight: 40, reps: 12, completed: false },
  });

  await view.retype('press', 3, 'warmup');

  expect(view.row('press', 1)).toMatchObject({ id: 'w3', type: 'warmup' });
  expect(view.row('press', 2)?.id).toBe('w1');
  expect(view.row('press', 3)?.id).toBe('w2');
});

it('moves a warmup retyped to normal after remaining warmups', async () => {
  const id = 'warmup-retype-to-normal';
  const view = makeView(id, {
    'press:1': { id: 'wu1', weight: 20, reps: 12, completed: false, type: 'warmup' },
    'press:2': { id: 'wu2', weight: 40, reps: 10, completed: false, type: 'warmup' },
    'press:3': { id: 'w1', weight: 80, reps: 8, completed: false },
  });

  await view.retype('press', 1, 'normal');

  expect(view.row('press', 1)).toMatchObject({ id: 'wu2', type: 'warmup' });
  expect(view.row('press', 2)).toMatchObject({ id: 'wu1', type: 'normal' });
  expect(view.row('press', 3)?.id).toBe('w1');
});

it('preserves completed status when adding a warmup shifts a completed working set', async () => {
  const id = 'warmup-shift-completed';
  const view = makeView(id, {
    'press:1': { id: 'w1', weight: 80, reps: 8, completed: true },
    'press:2': { id: 'w2', weight: 80, reps: 8, completed: false },
  });

  await view.addSet(exercise, 'warmup');

  expect(view.row('press', 1)).toMatchObject({ type: 'warmup', completed: false });
  expect(view.row('press', 2)).toMatchObject({ id: 'w1', completed: true });
  expect(view.row('press', 3)).toMatchObject({ id: 'w2', completed: false });
});

it('a set still to do takes the load of its new kind, and gets it back', async () => {
  const view = makeView('warmup-retype-load', {
    'press:1': { id: 'w1', weight: 80, reps: 8, completed: false },
    'press:2': { id: 'w2', weight: 80, reps: 8, completed: false },
  });

  await view.retype('press', 2, 'warmup');
  expect(view.row('press', 1)).toMatchObject({ id: 'w2', type: 'warmup', weight: 40, reps: 10 });

  await view.retype('press', 1, 'normal');
  expect(view.row('press', 1)).toMatchObject({ id: 'w2', type: 'normal', weight: 80, reps: 8 });
});

it('never suggests a warmup lighter than the one before, nor changes the others when one is edited', async () => {
  const view = makeView('warmup-steps', {
    'press:1': { id: 'wu1', weight: 65, reps: 5, completed: false, type: 'warmup' },
    'press:2': { id: 'w1', weight: 80, reps: 8, completed: false },
  });

  await view.addSet(exercise, 'warmup');
  expect(view.row('press', 2)).toMatchObject({ type: 'warmup', weight: 65 });

  view.row('press', 1)!.weight = 30;
  view.weightChanged(exercise, 1);
  expect(view.row('press', 2)?.weight).toBe(65);
});
