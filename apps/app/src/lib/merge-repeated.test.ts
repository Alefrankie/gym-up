import { expect, it } from 'vitest';
import type { RoutineExerciseDto } from '@gym-up/contracts';
import { mergeRepeated } from './merge-repeated';

const ex = (id: string, exerciseId: string, extra: Partial<RoutineExerciseDto> = {}) =>
  ({ id, exerciseId, exerciseName: exerciseId, muscleGroup: 'chest', targetSets: 3, targetReps: 10, exerciseOrder: 1, ...extra }) as RoutineExerciseDto;

it('leaves a normal routine as it is', () => {
  const list = [ex('1', 'bench'), ex('2', 'row')];
  expect(mergeRepeated(list)).toBe(list);
});

it('joins the sets of an exercise listed twice, in its first place', () => {
  const out = mergeRepeated([ex('1', 'bench', { targetSets: 1, sets: [{ reps: 5, type: 'normal', weight: 80 }] }), ex('2', 'row'), ex('3', 'bench', { targetSets: 2, targetReps: 12 })]);
  expect(out.map((e) => [e.id, e.targetSets])).toEqual([['1', 3], ['2', 3]]);
  expect(out[0]!.sets).toEqual([{ reps: 5, type: 'normal', weight: 80 }, { reps: 12, type: 'normal' }, { reps: 12, type: 'normal' }]);
});

it('never plans more sets than a workout allows', () => {
  expect(mergeRepeated([ex('1', 'bench', { targetSets: 15 }), ex('2', 'bench', { targetSets: 15 })])[0]!.targetSets).toBe(20);
});
