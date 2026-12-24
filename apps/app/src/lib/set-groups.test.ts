import { expect, it } from 'vitest';
import { groupSets } from './set-groups';
import { readable } from './weight';

const s = (n: number, reps: number, weight = 50, more = {}) => ({ n, reps, weight, type: 'normal', ...more });
const counts = (sets: ReturnType<typeof s>[]) => groupSets(sets).map((g) => [g.set.n, g.count]);

it('joins equal sets in a row and keeps their order', () => {
  expect(counts([s(1, 10), s(2, 10), s(3, 10)])).toEqual([[1, 3]]);
  expect(counts([s(1, 10), s(2, 10), s(3, 8), s(4, 10)])).toEqual([[1, 2], [3, 1], [4, 1]]);
  expect(counts([])).toEqual([]);
});

it('keeps apart sets that differ in anything the reader sees', () => {
  expect(counts([s(1, 10, 50, { type: 'warmup' }), s(2, 10)])).toHaveLength(2);
  expect(counts([s(1, 10, 50, { repsRight: 8 }), s(2, 10, 50, { repsRight: 10 })])).toHaveLength(2);
  expect(counts([s(1, 10, 50, { drops: [{ reps: 8, weight: 40 }] }), s(2, 10, 50, { drops: [] })])).toHaveLength(2);
});

it('shows a record on its own', () => {
  expect(counts([s(1, 10, 50, { record: true }), s(2, 10, 50, { record: true })])).toEqual([[1, 1], [2, 1]]);
});

it.each([[41.957, 42], [92.98, 93], [61.235, 61.25], [22.68, 22.7], [41.25, 41.25], [42.5, 42.5], [0, 0], [31.1, 31.1]])('reads %f kg as %f', (kg, shown) => {
  expect(readable(kg, 'kg')).toBe(shown);
});
