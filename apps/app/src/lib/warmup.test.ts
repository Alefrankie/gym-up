import { expect, it } from 'vitest';
import { retypePlanned, warmupSet } from './warmup';

const climb = (working: number, unit: 'kg' | 'lbs', bar?: number) => [0, 1, 2, 3].map((i) => warmupSet(working, i, unit, bar).weight);

it('climbs to the working weight in plates that exist', () => {
  expect(climb(100, 'kg', 20)).toEqual([50, 70, 85, 85]);
  expect(climb(62.5, 'kg', 20)).toEqual([30, 42.5, 52.5, 52.5]);
  expect(climb(225, 'lbs', 45)).toEqual([110, 155, 190, 190]);
});

it('never goes under the bar nor over the working weight', () => {
  expect(climb(30, 'kg', 20)).toEqual([20, 20, 25, 25]);
  expect(climb(15, 'kg', 20)).toEqual([15, 15, 15, 15]);
  expect(climb(0, 'kg', 20)).toEqual([0, 0, 0, 0]);
});

it('asks for fewer reps as it gets heavier', () => {
  expect([0, 1, 2].map((i) => warmupSet(80, i, 'kg').reps)).toEqual([10, 6, 3]);
});

it('a planned set that becomes a warm-up drops the copied weight and goes first', () => {
  const plan = [{ reps: 5, type: 'normal' as const, weight: 100 }, { reps: 5, type: 'normal' as const, weight: 100 }];
  const warm = retypePlanned(plan, 1, 'warmup');
  expect(warm).toEqual([{ reps: 5, type: 'warmup' }, plan[0]]);
  expect(retypePlanned(warm, 0, 'drop')).toEqual([{ reps: 5, type: 'drop', weight: 100 }, plan[0]]);
});

it('a weight of its own stays when the kind changes', () => {
  const plan = [{ reps: 8, type: 'normal' as const, weight: 40 }, { reps: 5, type: 'normal' as const, weight: 100 }];
  expect(retypePlanned(plan, 0, 'warmup')[0]).toEqual({ reps: 8, type: 'warmup', weight: 40 });
});
