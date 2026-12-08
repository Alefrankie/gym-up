import 'fake-indexeddb/auto';
import type { RoutineExerciseDto } from '@gym-up/contracts';
import { describe, expect, it } from 'vitest';
import { loadSnapshot } from './workout-session';
import { WorkoutView } from './workout-view.svelte';

// DR-0040: a unilateral exercise logs reps per side; both sides count toward volume.

const row = (exerciseId: string, isUnilateral: boolean): RoutineExerciseDto => ({
  id: `routine-${exerciseId}`,
  exerciseId,
  exerciseName: exerciseId,
  muscleGroup: 'upper_back',
  isUnilateral,
  targetSets: 2,
  targetReps: 10,
  exerciseOrder: 0,
});

function viewWith(id: string) {
  const view = new WorkoutView(id);
  view.snap = {
    workoutId: id,
    routineDayId: 'day',
    dayName: 'Training',
    exercises: [row('one-arm-row', true), row('bench', false)],
    rows: {
      'one-arm-row:1': { id: 'u1', weight: 20, reps: 10, completed: true },
      'one-arm-row:2': { id: 'u2', weight: 20, reps: 10, repsRight: 8, completed: true },
      'bench:1': { id: 'b1', weight: 100, reps: 5, completed: true },
      'bench:2': { id: 'b2', weight: 40, reps: 10, completed: true, type: 'warmup' },
    },
    status: 'in_progress',
    unit: 'kg',
    startedAt: 0,
  };
  return view;
}

describe('unilateral sets (DR-0040)', () => {
  it('knows which exercises are unilateral', () => {
    const view = viewWith('uni-flag');
    expect(view.isUnilateral('one-arm-row')).toBe(true);
    expect(view.isUnilateral('bench')).toBe(false);
  });

  it('counts both sides of unilateral sets in the volume, equal sides included', () => {
    const view = viewWith('uni-volume');
    // (10 + 10) × 20 + (10 + 8) × 20 + 5 × 100; the warm-up does not count.
    expect(view.volume).toBe(400 + 360 + 500);
  });

  it('lists both sides in the done sets and nothing extra for bilateral ones', () => {
    const view = viewWith('uni-done');
    const [uni] = view.snap!.exercises;
    expect(view.doneSets(uni!).map((s) => [s.reps, s.repsRight])).toEqual([
      [10, 10],
      [10, 8],
    ]);
    expect(view.doneSets(view.snap!.exercises[1]!).every((s) => s.repsRight === null)).toBe(true);
  });

  it('splits a side and goes back to equal when both sides match again', async () => {
    const id = 'uni-split';
    const view = viewWith(id);
    await view.setSideReps('one-arm-row', 1, 'right', 7);
    expect(view.row('one-arm-row', 1)).toMatchObject({ reps: 10, repsRight: 7 });
    await view.setSideReps('one-arm-row', 1, 'left', 7);
    expect(view.row('one-arm-row', 1)?.repsRight).toBeNull();
    expect((await loadSnapshot(id))?.rows['one-arm-row:1']).toMatchObject({ reps: 7, repsRight: null });
  });
});
