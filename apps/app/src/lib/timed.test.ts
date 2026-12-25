import { describe, expect, it } from 'vitest';
import { clock, parseClock, plannedSeconds } from './timed';

describe('time of a set', () => {
  it('is written as a clock', () => {
    expect([5, 45, 90, 750, 3900].map(clock)).toEqual(['0:05', '0:45', '1:30', '12:30', '1:05:00']);
  });
  it('reads what is written back', () => {
    for (const s of [5, 45, 90, 750, 3900]) expect(parseClock(clock(s))).toBe(s);
  });
  it('reads bare digits, which is all a phone number pad has', () => {
    expect(parseClock('45', 'duration')).toBe(45);
    expect(parseClock('90', 'duration')).toBe(90);
    expect(parseClock('130', 'duration')).toBe(90);
    expect(parseClock('20', 'distance_duration')).toBe(1200);
    expect(parseClock('2030', 'distance_duration')).toBe(1230);
    expect(parseClock('10500')).toBe(3900);
  });
  it('accepts the separators at hand and refuses the rest', () => {
    expect(parseClock('1.30')).toBe(90);
    expect(parseClock("1'30")).toBe(90);
    for (const bad of ['', '0', 'abc', '1:', '-5', '5:00:00']) expect(parseClock(bad)).toBeNull();
  });
  it('starts old plans from something sensible', () => {
    expect(plannedSeconds('duration', { reps: 45 })).toBe(45);
    expect(plannedSeconds('duration', { reps: 10 })).toBe(30);
    expect(plannedSeconds('distance_duration', undefined, 10)).toBe(600);
    expect(plannedSeconds('duration', { reps: 1, seconds: 75 })).toBe(75);
  });
});
