import type { CalendarDayDto } from '@gym-up/contracts';

export interface YearRecap {
  /** Finished workouts: two on one day are two. */
  workouts: number;
  /** Days with at least one, YYYY-MM-DD. */
  days: string[];
  /** Weeks (Monday to Sunday) with at least one. */
  weeks: number;
  /** The month with the most workouts, 0 to 11; the latest one when several tie. Null in an empty year. */
  best: { month: number; workouts: number } | null;
}

const monday = (ymd: string) => {
  const at = Date.parse(`${ymd}T00:00:00Z`);
  return at - ((new Date(at).getUTCDay() + 6) % 7) * 86_400_000;
};

/** What a calendar year added up to, from the same days the training calendar draws. */
export function yearRecap(calendar: CalendarDayDto[], year: string): YearRecap {
  const trained = calendar.filter((d) => d.hasWorkout && d.date.startsWith(`${year}-`));
  const months = Array.from({ length: 12 }, () => 0);
  for (const d of trained) months[Number(d.date.slice(5, 7)) - 1]! += d.workouts ?? 1;
  const top = Math.max(...months);
  return {
    workouts: months.reduce((a, b) => a + b, 0),
    days: trained.map((d) => d.date).sort(),
    weeks: new Set(trained.map((d) => monday(d.date))).size,
    best: top ? { month: months.lastIndexOf(top), workouts: top } : null,
  };
}

/** The months of half a year as columns of weeks, Monday first; null where a day belongs to another half. */
export function halfYear(year: string, half: 0 | 1): (string | null)[][] {
  const from = Date.UTC(Number(year), half * 6, 1);
  const to = Date.UTC(Number(year), half * 6 + 6, 1);
  const columns: (string | null)[][] = [];
  for (let week = monday(new Date(from).toISOString().slice(0, 10)); week < to; week += 7 * 86_400_000) {
    columns.push(
      Array.from({ length: 7 }, (_, d) => {
        const at = week + d * 86_400_000;
        return at < from || at >= to ? null : new Date(at).toISOString().slice(0, 10);
      }),
    );
  }
  return columns;
}
