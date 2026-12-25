import { describe, expect, it } from 'vitest';
import { estimateMinutes } from './workout-math';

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
