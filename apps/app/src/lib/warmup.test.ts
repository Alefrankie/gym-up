import { expect, it } from 'vitest';
import { warmupSet } from './warmup';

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
