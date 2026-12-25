// src/lib/contexts/progress/domain/ports/ProgressRepository.ts
//
// Abstract port for progress-related reads. Per ADR-007.
// The concrete impl lives in `infrastructure/sqlite/sqlite-progress.repository.ts`.
//
// Per golden-rules (Cross-Context Isolation): the SQLite impl reads from
// workout-tracking tables (workouts, workout_entries) via SQL — it does
// NOT import any workout-tracking repository. The data is shared at the
// schema level, not at the bounded-context level.
//
// Per ADR-006: weights are returned in KG. Display conversion at the UI layer.

import type { RecordCandidate } from '../personal-records';
import type { CalendarDay, Streak } from '../progress.types';

/**
 * Raw row shape returned by `getExerciseHistory`. The use case
 * aggregates these into `ChartDataPoint[]` (one per calendar day).
 */
export interface RawEntry {
  workoutDate: Date;
  reps: number;
  /** Right-side reps of a unilateral set (DR-0040); null/absent otherwise. */
  repsRight?: number | null;
  /** Time in seconds of a set done by time; null/absent otherwise. */
  durationSeconds?: number | null;
  /** Metres of a cardio set; null/absent when not noted. */
  distanceM?: number | null;
  weight: number; // kg
}

export abstract class ProgressRepository {
  /**
   * Fetch all completed-workout entries for the given user + exercise,
   * optionally filtered by `since` (inclusive lower bound on workoutDate).
   * `since === null` means "all time".
   * Ordered by `workoutDate ASC` (oldest first) so the use case can
   * stream-friendly aggregate.
   */
  abstract getExerciseHistory(
    userId: string,
    exerciseId: string,
    since: Date | null,
  ): Promise<RawEntry[]>;

  /**
   * Every distinct weight and reps the user has done per exercise in completed
   * workouts, warm-ups aside, with the first day of each (DR-0020).
   */
  abstract getRecordCandidates(userId: string): Promise<RecordCandidate[]>;

  /**
   * Fetch `days` calendar days (most recent), each annotated with
   * whether a completed workout occurred that day. Used by the
   * calendar grid (story 3.3, port defined here per readme).
   */
  abstract getCalendarData(
    userId: string,
    days: number,
    timeZone?: string,
  ): Promise<CalendarDay[]>;

  /**
   * Count completed workouts across planned training days, skipping planned
   * rest days and frozen days. A missed planned training day breaks the streak.
   */
  abstract getStreak(userId: string, timeZone?: string): Promise<Streak>;

  /** Record a frozen day (YYYY-MM-DD on the person's calendar). Idempotent. Per DR-0032. */
  abstract addFreeze(userId: string, day: string): Promise<void>;

  /** Training days the active program asks of a week now; null without a plan. */
  abstract getWeekGoal(userId: string): Promise<number | null>;

  /**
   * Stores the goal from that Monday on; without a plan one day is enough. The first time, `before` becomes the goal
   * of every earlier week. A first plan (nothing stored, no goal before) changes no goal, so nothing is stored.
   */
  abstract saveWeekGoal(userId: string, fromWeek: string, goal: number | null, before: number | null): Promise<void>;
}
