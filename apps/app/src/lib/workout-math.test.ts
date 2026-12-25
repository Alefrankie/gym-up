import { describe, expect, it } from 'vitest';
import { estimateMinutes, formatRest, hoursMinutes } from './workout-math';

describe('rounding', () => {
  it('never shows 60 minutes or 60 seconds', () => {
    expect(hoursMinutes(3580)).toEqual([1, 0]);
    expect(hoursMinutes(2700)).toEqual([0, 45]);
    expect(formatRest(119.6)).toBe(`2'00"`);
    expect(formatRest(90)).toBe(`1'30"`);
  });
});

describe('estimateMinutes', () => {
  it('counts 45 s of work and 90 s of rest a set', () => {
    expect(estimateMinutes([{ targetSets: 4 }, { targetSets: 4, restSeconds: 60 }])).toBe(15);
  });

  it('counts the time a set asks for when the exercise is done by time', () => {
    const run = { targetSets: 1, targetReps: 10, restSeconds: 0, type: 'distance_duration' };
    expect(estimateMinutes([{ ...run, sets: [{ reps: 10, seconds: 1800 }] }])).toBe(30);
    expect(estimateMinutes([{ ...run, sets: null }])).toBe(10);
  });
});
