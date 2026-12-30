import type { WorkoutHistoryItemDto } from '@gym-up/contracts';
import { toDisplayVolume, type WeightUnit } from '#lib/weight';

/** Minimum duration (1 min) to show time/kcal; below this is usually a quick back-fill, not training time. */
export const MIN_MEANINGFUL_DURATION_S = 60;
/** Maximum duration (6 h); above this is a session left open, which would print absurd calories. */
export const MAX_MEANINGFUL_DURATION_S = 6 * 3600;

export function isMeaningfulDuration(seconds: number | null | undefined): seconds is number {
  return typeof seconds === 'number' && seconds >= MIN_MEANINGFUL_DURATION_S && seconds < MAX_MEANINGFUL_DURATION_S;
}

/** Compact training duration for list rows and month headers: "50 min", "1h 26m", "2h". */
export function formatCompactDuration(seconds: number): string {
  const totalMin = Math.max(1, Math.round(seconds / 60));
  if (totalMin < 60) return `${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export interface MonthPulseDay {
  day: number;
  volume: number;
  /** Bar height percentage (0 for empty days, 24–100 for trained days). */
  pct: number;
  kind: 'empty' | 'done' | 'latest' | 'peak';
}

export interface HistoryMonthGroup {
  key: string;
  year: number;
  month: number;
  label: string;
  shortMonth: string;
  daysInMonth: number;
  items: WorkoutHistoryItemDto[];
  /** Finished workouts: one still open is listed, but it does not count yet (the same as Progress). */
  completed: number;
  totalVolume: number;
  totalDurationSeconds: number;
  totalKcal: number;
  maxVolume: number;
  peakId: string | null;
  peakItem: WorkoutHistoryItemDto | null;
  /** Days with a finished workout. */
  trainedDays: number;
  pulse: MonthPulseDay[];
}

export interface GroupHistoryOptions {
  locale: string;
  bodyWeightKg: number;
}

/** Groups paginated workout history items by local calendar month with monthly totals, peak workout and daily pulse bars. */
export function groupHistoryByMonth(
  items: readonly WorkoutHistoryItemDto[],
  { locale, bodyWeightKg }: GroupHistoryOptions,
): HistoryMonthGroup[] {
  const raw: { key: string; year: number; month: number; items: WorkoutHistoryItemDto[] }[] = [];
  const byKey = new Map<string, (typeof raw)[number]>();
  for (const item of items) {
    const d = new Date(item.workoutDate);
    const year = d.getFullYear();
    const month = d.getMonth();
    const key = `${year}-${month}`;
    let g = byKey.get(key);
    if (!g) {
      g = { key, year, month, items: [] };
      byKey.set(key, g);
      raw.push(g);
    }
    g.items.push(item);
  }

  return raw.map((g) => {
    const refDate = new Date(g.year, g.month, 1);
    const rawLabel = refDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
    const shortMonth = refDate.toLocaleDateString(locale, { month: 'short' }).replaceAll('.', '');
    const daysInMonth = new Date(g.year, g.month + 1, 0).getDate();

    let totalVolume = 0;
    let totalDurationSeconds = 0;
    let totalKcal = 0;
    let maxVolume = 0;
    let completedWithVolume = 0;
    let bestItem: WorkoutHistoryItemDto | null = null;
    let latestDay = 0;

    const dayVolume = new Map<number, number>();
    const trainedSet = new Set<number>();
    const completedDays = new Set<number>();
    let completed = 0;

    for (const item of g.items) {
      const day = new Date(item.workoutDate).getDate();
      trainedSet.add(day);
      if (day > latestDay) latestDay = day;

      if (item.status !== 'in_progress') {
        completed++;
        completedDays.add(day);
        const vol = Math.max(0, item.totalVolume);
        totalVolume += vol;
        dayVolume.set(day, (dayVolume.get(day) ?? 0) + vol);
        if (vol > 0) {
          completedWithVolume++;
          if (vol > maxVolume) {
            maxVolume = vol;
            bestItem = item;
          }
        }
      }

      if (isMeaningfulDuration(item.durationSeconds)) {
        totalDurationSeconds += item.durationSeconds;
        totalKcal += Math.round(5 * bodyWeightKg * (item.durationSeconds / 3600));
      }
    }

    // Only call out a "peak" workout when there are at least 2 completed sessions with volume to compare.
    const peakItem = completedWithVolume >= 2 ? bestItem : null;
    const peakId = peakItem?.id ?? null;
    const peakDay = peakItem ? new Date(peakItem.workoutDate).getDate() : null;

    let maxDayVolume = 0;
    for (const v of dayVolume.values()) {
      if (v > maxDayVolume) maxDayVolume = v;
    }

    const pulse: MonthPulseDay[] = Array.from({ length: daysInMonth }, (_, idx) => {
      const day = idx + 1;
      if (!trainedSet.has(day)) {
        return { day, volume: 0, pct: 0, kind: 'empty' };
      }
      const volume = dayVolume.get(day) ?? 0;
      const pct = maxDayVolume > 0 && volume > 0 ? Math.max(24, Math.round((volume / maxDayVolume) * 100)) : 32;
      const kind: MonthPulseDay['kind'] = day === peakDay ? 'peak' : day === latestDay ? 'latest' : 'done';
      return { day, volume, pct, kind };
    });

    return {
      key: g.key,
      year: g.year,
      month: g.month,
      label,
      shortMonth,
      daysInMonth,
      items: g.items,
      completed,
      totalVolume,
      totalDurationSeconds,
      totalKcal,
      maxVolume,
      peakId,
      peakItem,
      trainedDays: completedDays.size,
      pulse,
    };
  });
}

/** Formats monthly volume as tonnes when >= 1,000 kg (e.g. "98,4" + "t"), otherwise kg; whole pounds for who reads pounds. */
export function formatMonthVolume(totalKg: number, locale: string, unit: WeightUnit = 'kg'): { value: string; unit: 't' | 'kg' | 'lbs' } {
  if (unit === 'lbs') return { value: toDisplayVolume(totalKg, unit).toLocaleString(locale), unit };
  if (totalKg >= 1000) {
    return {
      value: (totalKg / 1000).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
      unit: 't',
    };
  }
  return {
    value: Math.round(totalKg).toLocaleString(locale),
    unit: 'kg',
  };
}
