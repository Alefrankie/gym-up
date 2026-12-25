// src/lib/contexts/progress/application/get-exercise-history.use-case.ts
//
// Use case: fetch exercise history aggregated by calendar day.
// Per architecture readme invariants:
//   - weight = max(weight) per day (kg)
//   - volume = Σ(reps × weight) per day (kg) — NOT set_number × reps × weight
//     (readme originally said set_number × reps × weight; that was a typo
//     — corrected in story-3.2 per Q5)
//
// Aggregation happens in this layer (not the repo) so the SQL stays
// straightforward and the use case remains unit-testable with real repos.

import { addDays, dayKey, instantOf } from '@/lib/shared/calendar-day';
import { type DateRange } from '../domain/progress.constants';
import { e1rm } from '../domain/personal-records';
import type { RawEntry } from '../domain/ports/ProgressRepository';
import { type ProgressRepository } from '../domain/ports/ProgressRepository';
import type {
  ChartDataPoint,
  GetExerciseHistoryInput,
} from '../domain/progress.types';

export class GetExerciseHistoryUseCase {
  constructor(private readonly progressRepository: ProgressRepository) {}

  /**
   * @param input.range    `'7d' | '30d' | 'all'` — date filter.
   * @param now            Reference "today" for the date filter.
   *                       Defaults to `new Date()`. Pass an explicit value
   *                       in tests to make them deterministic.
   */
  async execute(
    input: GetExerciseHistoryInput,
    now: Date = new Date(),
  ): Promise<ChartDataPoint[]> {
    const since = calculateCutoff(input.range, now, input.timeZone);
    const entries = await this.progressRepository.getExerciseHistory(
      input.userId,
      input.exerciseId,
      since,
    );
    return aggregateByDate(entries, input.timeZone);
  }
}

/**
 * "Last N days" in natural-day semantics (per Phase 1.5 discrepancy #4):
 *   `7d`  → cutoff = start of (today - 6 days)  → 7 calendar days inclusive
 *   `30d` → cutoff = start of (today - 29 days) → 30 calendar days inclusive
 *   `all` → no cutoff
 */
export function calculateCutoff(range: DateRange, now: Date, timeZone?: string): Date | null {
  if (range === 'all') {
    return null;
  }
  const days = range === '7d' ? 7 : 30;
  return instantOf(addDays(dayKey(now, timeZone), 1 - days), timeZone);
}

/**
 * Aggregate raw entries (per-set rows) into one chart point per day on the person's calendar.
 * - `weight` = max weight lifted that day
 * - `volume` = sum of (reps × weight) for all completed sets that day
 * - `reps` = most reps in one set, the weaker side of a unilateral one (as `computeRecords`)
 * - `totalReps` = every rep of the day
 * - `e1rm` = best estimated one-rep max of the day (DR-0020), when a set allows an estimate
 * - `seconds`, `totalSeconds` = longest set and total time, for sets done by time (they add no reps nor volume)
 * - `totalDistanceM` = metres of the day, when a set noted them
 *
 * Exported for unit testing.
 */
export function aggregateByDate(entries: RawEntry[], timeZone?: string): ChartDataPoint[] {
  const byDate = new Map<string, Omit<ChartDataPoint, 'date'>>();
  // Every set of a workout shares its instant: its day is worked out once.
  const days = new Map<number, string>();
  for (const entry of entries) {
    const at = entry.workoutDate.getTime();
    const dateKey = days.get(at) ?? dayKey(entry.workoutDate, timeZone);
    days.set(at, dateKey);
    const existing = byDate.get(dateKey) ?? { weight: 0, volume: 0, reps: 0, totalReps: 0 };
    existing.weight = Math.max(existing.weight, entry.weight);
    if (entry.distanceM != null) existing.totalDistanceM = (existing.totalDistanceM ?? 0) + entry.distanceM;
    // A unilateral set counts both sides (DR-0040).
    if (entry.durationSeconds != null) {
      existing.seconds = Math.max(existing.seconds ?? 0, entry.durationSeconds);
      existing.totalSeconds = (existing.totalSeconds ?? 0) + entry.durationSeconds;
      byDate.set(dateKey, existing);
      continue;
    }
    const done = entry.reps + (entry.repsRight ?? 0);
    existing.volume += done * entry.weight;
    existing.totalReps += done;
    const reps = Math.min(entry.reps, entry.repsRight ?? entry.reps);
    existing.reps = Math.max(existing.reps, reps);
    const estimate = e1rm(entry.weight, reps);
    if (estimate !== null) existing.e1rm = Math.max(existing.e1rm ?? 0, estimate);
    byDate.set(dateKey, existing);
  }
  return Array.from(byDate.entries())
    .map(([date, day]) => ({ date, ...day }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
