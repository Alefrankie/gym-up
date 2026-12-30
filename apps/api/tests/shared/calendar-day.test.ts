import { describe, expect, it } from 'vitest';
import { addDays, dayBounds, dayKey, instantOf, isRealCalendarDay, mondayOf, safeTimeZone } from '@/lib/shared/calendar-day';

const at = (iso: string) => new Date(iso);

describe('calendar days', () => {
  it('an evening in Mexico City and a night in Madrid fall on their own day', () => {
    expect(dayKey(at('2026-12-25T02:30:00Z'), 'America/Mexico_City')).toBe('2026-12-24');
    expect(dayKey(at('2026-12-24T23:30:00Z'), 'Europe/Madrid')).toBe('2026-12-25');
    expect(dayKey(at('2026-12-25T02:30:00Z'))).toBe('2026-12-25');
  });

  it('a day starts at local midnight, also when the clocks change', () => {
    expect(instantOf('2026-12-24', 'America/Mexico_City').toISOString()).toBe('2026-12-24T06:00:00.000Z');
    const spring = dayBounds(at('2026-03-29T12:00:00Z'), 'Europe/Madrid');
    expect(spring).toEqual({ from: at('2026-03-28T23:00:00Z'), to: at('2026-03-29T22:00:00Z') });
    const autumn = dayBounds(at('2026-10-25T12:00:00Z'), 'Europe/Madrid');
    expect(autumn).toEqual({ from: at('2026-10-24T22:00:00Z'), to: at('2026-10-25T23:00:00Z') });
  });

  it('a midnight that does not exist is the first moment of that day', () => {
    // Chile moves its clocks at midnight: 2026-09-06 begins at 01:00.
    const from = instantOf('2026-09-06', 'America/Santiago');
    expect(from.toISOString()).toBe('2026-09-06T04:00:00.000Z');
    expect(dayKey(from, 'America/Santiago')).toBe('2026-09-06');
    expect(dayKey(new Date(from.getTime() - 1), 'America/Santiago')).toBe('2026-09-05');
  });

  it('noon of a day is that day in every zone', () => {
    for (const zone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Kolkata', 'UTC']) {
      expect(dayKey(instantOf('2026-06-15', zone, 12), zone)).toBe('2026-06-15');
    }
  });

  it('weeks start on Monday and keys cross months', () => {
    expect(mondayOf('2026-12-27')).toBe('2026-12-21');
    expect(mondayOf('2026-12-28')).toBe('2026-12-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('a missing or invented zone is UTC', () => {
    expect([undefined, '', 'Mars/Olympus', 'x'.repeat(200)].map(safeTimeZone)).toEqual(['UTC', 'UTC', 'UTC', 'UTC']);
    expect(safeTimeZone('Europe/Lisbon')).toBe('Europe/Lisbon');
  });

  it('rejects non-existent calendar dates like Feb 31 or month 99', () => {
    expect(isRealCalendarDay('2026-02-28')).toBe(true);
    expect(isRealCalendarDay('2024-02-29')).toBe(true);
    expect(isRealCalendarDay('2026-02-29')).toBe(false);
    expect(isRealCalendarDay('2026-02-31')).toBe(false);
    expect(isRealCalendarDay('2026-99-99')).toBe(false);
    expect(isRealCalendarDay('not-a-date')).toBe(false);
  });
});
