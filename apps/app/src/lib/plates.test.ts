import { describe, expect, it } from 'vitest';
import { loadBar, sideText } from './plates';

describe('loadBar', () => {
  it('splits a weight into the plates of each side', () => {
    expect(loadBar(60, 20, 'kg')).toEqual({ side: [20], short: 0 });
    expect(loadBar(42.5, 20, 'kg')).toEqual({ side: [10, 1.25], short: 0 });
    expect(loadBar(142.5, 20, 'kg')).toEqual({ side: [20, 20, 20, 1.25], short: 0 });
    expect(loadBar(225, 45, 'lbs')).toEqual({ side: [45, 45], short: 0 });
  });

  it('handles the bar alone, less than the bar and what plates cannot reach', () => {
    expect(loadBar(20, 20, 'kg')).toEqual({ side: [], short: 0 });
    expect(loadBar(15, 20, 'kg')).toBeNull();
    expect(loadBar(61, 20, 'kg')).toEqual({ side: [20], short: 1 });
  });

  it('always adds up to the weight', () => {
    for (let w = 20; w <= 220; w += 0.5) {
      const { side, short } = loadBar(w, 20, 'kg')!;
      expect(20 + 2 * side.reduce((n, p) => n + p, 0) + short).toBeCloseTo(w, 5);
      expect(short).toBeLessThan(2.5);
    }
  });
});

it('groups repeated plates', () => {
  expect(sideText([20, 20, 5], String)).toBe('2 × 20 + 5');
  expect(sideText([10, 1.25], String)).toBe('10 + 1.25');
});
