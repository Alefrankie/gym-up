import { describe, expect, it } from 'vitest';
import { dayOf, daysSince, localDay } from './dates';

describe('days since a workout', () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour);

  it('counts calendar days, not hours', () => {
    expect(daysSince(at(23, 22).toISOString(), at(24, 8))).toBe(1);
    expect(daysSince(at(23, 7).toISOString(), at(24, 23))).toBe(1);
    expect(daysSince(at(24, 1).toISOString(), at(24, 23))).toBe(0);
  });
  it('takes a plain day as it is, and never goes below zero', () => {
    expect(daysSince('2026-12-17', at(24, 1))).toBe(7);
    expect(daysSince('2026-12-25', at(24, 1))).toBe(0);
  });
  it('puts a moment on the day of the phone', () => {
    expect(dayOf(at(23, 23).toISOString())).toBe(localDay(at(23, 23)));
    expect(dayOf('2026-12-23')).toBe('2026-12-23');
  });
});
