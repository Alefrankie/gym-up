import { describe, expect, it } from 'vitest';
import { masteredWeight, nextWeight } from './progression';

const sets = (...list: [number, number][]) => list.map(([weight, reps]) => ({ weight, reps }));

describe('the weight that is due to go up', () => {
  it('is the one whose every set reached its reps', () => {
    expect(masteredWeight(sets([50, 10], [50, 12], [50, 10]), [10, 10, 10])).toBe(50);
    expect(masteredWeight(sets([50, 10], [50, 10], [50, 9]), [10, 10, 10])).toBeNull();
  });
  it('is the most repeated, whatever a lighter set did', () => {
    expect(masteredWeight(sets([40, 6], [50, 10], [50, 10]), [10, 10, 10])).toBe(50);
    expect(masteredWeight(sets([40, 12], [45, 10], [50, 8]), [12, 10, 8])).toBe(50);
  });
  it('is none after a short session, nor without weight', () => {
    expect(masteredWeight(sets([50, 10]), [10, 10, 10])).toBeNull();
    expect(masteredWeight(sets([0, 20], [0, 20]), [10, 10])).toBeNull();
    expect(masteredWeight([], [])).toBeNull();
  });
});

describe('the next weight', () => {
  it('goes up by what the equipment and the muscle allow', () => {
    expect(nextWeight(50, 'kg', 'barbell', 'chest')).toBe(52.5);
    expect(nextWeight(42.5, 'kg', 'barbell', 'quadriceps')).toBe(47.5);
    expect(nextWeight(8, 'kg', 'dumbbell', 'shoulders')).toBe(9);
    expect(nextWeight(22.5, 'kg', 'dumbbell', 'chest')).toBe(24);
    expect(nextWeight(16, 'kg', 'kettlebell', 'glutes')).toBe(20);
    expect(nextWeight(135, 'lbs', 'barbell', 'chest')).toBe(140);
    expect(nextWeight(35, 'lbs', 'kettlebell', 'glutes')).toBe(44);
  });
  it('is always heavier, and never by more than a step', () => {
    for (const unit of ['kg', 'lbs'] as const)
      for (const eq of ['barbell', 'machine', 'dumbbell', 'kettlebell', 'other', null])
        for (let w = 1; w < 200; w += 0.7) {
          const up = nextWeight(w, unit, eq, 'glutes') - w;
          expect(up).toBeGreaterThan(0);
          expect(up).toBeLessThanOrEqual(10.001);
        }
  });
});
