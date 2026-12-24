import { describe, expect, it } from 'vitest';
import { routineForDate, weekdayOf, withNamedDays } from './weekday-routine';

const r = (name: string, n = 1) => ({ name, exercises: Array.from({ length: n }) });

describe('weekday routines', () => {
  it('reads the weekday at the start of a name, in English, Spanish or Portuguese', () => {
    expect(weekdayOf('Friday')).toBe(5);
    expect(weekdayOf('Miércoles, espalda')).toBe(3);
    expect(weekdayOf('Segunda-feira, peito')).toBe(1);
    expect(weekdayOf('Terça, costas')).toBe(2);
    expect(weekdayOf('Quarta-feira')).toBe(3);
    expect(weekdayOf('Quinta, pernas')).toBe(4);
    expect(weekdayOf('Sexta-feira')).toBe(5);
    expect(weekdayOf('Día 1')).toBeNull();
  });

  it('picks the routine for the date, or a rest day with the next one', () => {
    const week = [r('Monday'), r('Tuesday'), r('Wednesday'), r('Thursday'), r('Friday'), r('Día 6', 0)];
    const friday = new Date(2026, 9, 30);
    expect(routineForDate(week, friday)?.today?.name).toBe('Friday');
    const saturday = new Date(2026, 9, 31);
    expect(routineForDate(week, saturday)).toMatchObject({ today: null, next: { name: 'Monday' }, nextWeekday: 1 });
  });

  it('keeps the other routines on the calendar when one named after a weekday gets another day', () => {
    const [mon, ...rest] = withNamedDays([r('Monday'), r('Tuesday'), r('Friday')]);
    const edited = [{ ...mon!, weekday: 6, weekdays: [6] }, ...rest];
    expect(routineForDate(edited, new Date(2026, 9, 30))?.today?.name).toBe('Friday');
    expect(routineForDate(edited, new Date(2026, 9, 31))?.today?.name).toBe('Monday');
  });

  it('gives no days to a program that is a rotation or already has some', () => {
    const rotation = [r('Monday'), r('Upper A')];
    expect(withNamedDays(rotation)).toEqual(rotation);
    const set = [{ ...r('Monday'), weekdays: [2] }, { ...r('Friday'), weekdays: [] }];
    expect(withNamedDays(set)).toEqual(set);
  });

  it('leaves programs without weekday names to the rotation', () => {
    expect(routineForDate([r('Día A'), r('Día B')], new Date(2026, 9, 30))).toBeNull();
  });
});
