import { describe, expect, it } from 'vitest';
import { halfYear, yearRecap } from './year-recap';

const day = (date: string, workouts = 1) => ({ date, hasWorkout: workouts > 0, workouts }) as never;

describe('yearRecap', () => {
  it('counts workouts, days, weeks and the best month of that year only', () => {
    const r = yearRecap([day('2025-12-31'), day('2026-01-01'), day('2026-03-02', 2), day('2026-03-08'), day('2026-03-09'), day('2026-03-10', 0)], '2026');
    expect(r).toEqual({ workouts: 5, days: ['2026-01-01', '2026-03-02', '2026-03-08', '2026-03-09'], weeks: 3, best: { month: 2, workouts: 4 } });
  });
  it('prefers the latest month on a tie', () => expect(yearRecap([day('2026-02-01'), day('2026-05-01')], '2026').best?.month).toBe(4));
  it('has no best month in an empty year', () => expect(yearRecap([], '2026')).toEqual({ workouts: 0, days: [], weeks: 0, best: null }));
});

describe('halfYear', () => {
  it.each(['2024', '2026', '2028'])('holds every day of %s once', (year) => {
    const days = [...halfYear(year, 0), ...halfYear(year, 1)].flat().filter(Boolean);
    expect(new Set(days).size).toBe(days.length);
    expect(days.length).toBe(Number(year) % 4 ? 365 : 366);
    expect([days[0], days.at(-1)]).toEqual([`${year}-01-01`, `${year}-12-31`]);
    expect(Math.max(halfYear(year, 0).length, halfYear(year, 1).length)).toBeLessThanOrEqual(28);
  });
});
