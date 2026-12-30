import { describe, expect, it } from 'vitest';
import type { WorkoutHistoryItemDto } from '@gym-up/contracts';
import {
  formatCompactDuration,
  formatMonthVolume,
  groupHistoryByMonth,
  isMeaningfulDuration,
} from './history-month';

function makeItem(overrides: Partial<WorkoutHistoryItemDto> = {}): WorkoutHistoryItemDto {
  return {
    id: crypto.randomUUID(),
    workoutDate: '2026-11-30T10:00:00.000Z',
    routineDayName: 'Monday',
    exerciseCount: 6,
    totalVolume: 5000,
    warmupSets: 0,
    dropSets: 0,
    failureSets: 0,
    status: 'completed',
    durationSeconds: 3000,
    ...overrides,
  };
}

describe('isMeaningfulDuration', () => {
  it('rejects null, undefined, sub-minute noise and sessions left open >= 6 h', () => {
    expect(isMeaningfulDuration(null)).toBe(false);
    expect(isMeaningfulDuration(undefined)).toBe(false);
    expect(isMeaningfulDuration(0)).toBe(false);
    expect(isMeaningfulDuration(7)).toBe(false);
    expect(isMeaningfulDuration(59)).toBe(false);
    expect(isMeaningfulDuration(6 * 3600)).toBe(false);
    expect(isMeaningfulDuration(7 * 3600)).toBe(false);
  });

  it('accepts durations between 1 minute and 6 hours', () => {
    expect(isMeaningfulDuration(60)).toBe(true);
    expect(isMeaningfulDuration(3019)).toBe(true);
    expect(isMeaningfulDuration(6 * 3600 - 1)).toBe(true);
  });
});

describe('formatCompactDuration', () => {
  it('formats minutes under an hour and hours + minutes above', () => {
    expect(formatCompactDuration(60)).toBe('1 min');
    expect(formatCompactDuration(50 * 60 + 19)).toBe('50 min');
    expect(formatCompactDuration(3600)).toBe('1h');
    expect(formatCompactDuration(86 * 60)).toBe('1h 26m');
    expect(formatCompactDuration(90 * 60)).toBe('1h 30m');
  });
});

describe('formatMonthVolume', () => {
  it('uses tonnes at or above 1000 kg and kg below', () => {
    expect(formatMonthVolume(9283, 'en')).toEqual({ value: '9.3', unit: 't' });
    expect(formatMonthVolume(1000, 'en')).toEqual({ value: '1.0', unit: 't' });
    expect(formatMonthVolume(850, 'en')).toEqual({ value: '850', unit: 'kg' });
  });

  it('uses whole pounds for who reads pounds', () => {
    expect(formatMonthVolume(9283, 'en', 'lbs')).toEqual({ value: '20,465', unit: 'lbs' });
  });
});

describe('groupHistoryByMonth', () => {
  it('computes totals, ignores sub-minute noise, flags peak and builds 30-day pulse', () => {
    const items = [
      makeItem({ id: 'w1', workoutDate: '2026-11-30T12:00:00.000Z', totalVolume: 4850, durationSeconds: 3019 }),
      makeItem({ id: 'w2', workoutDate: '2026-11-27T12:00:00.000Z', totalVolume: 6372, durationSeconds: 7 }),
      makeItem({ id: 'w3', workoutDate: '2026-11-25T12:00:00.000Z', totalVolume: 9283, durationSeconds: null }),
      makeItem({ id: 'w4', workoutDate: '2026-10-29T12:00:00.000Z', totalVolume: 6000, durationSeconds: 3600 }),
    ];

    const groups = groupHistoryByMonth(items, { locale: 'es', bodyWeightKg: 75 });
    expect(groups).toHaveLength(2);

    const nov = groups[0]!;
    expect(nov.daysInMonth).toBe(30);
    expect(nov.items).toHaveLength(3);
    expect(nov.totalVolume).toBe(4850 + 6372 + 9283);
    // 7s workout is ignored in monthly duration & kcal
    expect(nov.totalDurationSeconds).toBe(3019);
    expect(nov.totalKcal).toBe(Math.round(5 * 75 * (3019 / 3600)));
    expect(nov.maxVolume).toBe(9283);
    expect(nov.peakId).toBe('w3');
    expect(nov.trainedDays).toBe(3);
    expect(nov.pulse).toHaveLength(30);

    expect(nov.pulse[24]).toMatchObject({ day: 25, volume: 9283, pct: 100, kind: 'peak' });
    expect(nov.pulse[26]).toMatchObject({ day: 27, volume: 6372, pct: 69, kind: 'done' });
    expect(nov.pulse[29]).toMatchObject({ day: 30, volume: 4850, pct: 52, kind: 'latest' });
    expect(nov.pulse[0]).toMatchObject({ day: 1, volume: 0, pct: 0, kind: 'empty' });

    // Single workout in October does not get flagged as a peak
    const oct = groups[1]!;
    expect(oct.daysInMonth).toBe(31);
    expect(oct.peakId).toBeNull();
    expect(oct.peakItem).toBeNull();
    expect(oct.maxVolume).toBe(6000);
  });

  it('merges non-contiguous items from the same month without producing duplicate keys', () => {
    const items = [
      makeItem({ id: 'a', workoutDate: '2026-11-30T12:00:00.000Z' }),
      makeItem({ id: 'b', workoutDate: '2026-10-20T12:00:00.000Z' }),
      makeItem({ id: 'c', workoutDate: '2026-11-05T12:00:00.000Z' }),
    ];
    const groups = groupHistoryByMonth(items, { locale: 'es', bodyWeightKg: 75 });
    expect(groups.map((g) => g.key)).toEqual(['2026-10', '2026-9']);
    expect(groups[0]!.items.map((i) => i.id)).toEqual(['a', 'c']);
  });

  it('excludes in-progress workouts from volume totals while keeping their trained day in pulse', () => {
    const items = [
      makeItem({ id: 'live', workoutDate: '2026-11-30T12:00:00.000Z', status: 'in_progress', totalVolume: 9999 }),
      makeItem({ id: 'done', workoutDate: '2026-11-28T12:00:00.000Z', status: 'completed', totalVolume: 5000 }),
    ];

    const [nov] = groupHistoryByMonth(items, { locale: 'en', bodyWeightKg: 75 });
    expect(nov!.items).toHaveLength(2);
    expect(nov!.completed).toBe(1);
    expect(nov!.trainedDays).toBe(1);
    expect(nov!.totalVolume).toBe(5000);
    expect(nov!.peakId).toBeNull();
    expect(nov!.pulse[29]).toMatchObject({ day: 30, kind: 'latest', pct: 32 });
    expect(nov!.pulse[27]).toMatchObject({ day: 28, kind: 'done', pct: 100 });
  });
});
