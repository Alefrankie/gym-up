// src/lib/contexts/progress/domain/progress.types.ts
//
// Domain types for the Progress context.
//
// Per docs/architecture/contexts/progress/readme.md "Entities" + "Value Objects".
// All types are derived from workout-tracking data (no separate persistence).
//
// Per ADR-006: `weight` and `volume` are stored in KG. Display conversion
// (kg → lbs) happens at the UI layer (page), not here.

import type { DateRange } from './progress.constants';

/**
 * One aggregated data point per calendar day for a given exercise.
 * - `weight` = max weight lifted that day (kg)
 * - `volume` = sum of (reps × weight) for all sets of the exercise that day (kg)
 *
 * Per architecture readme invariant: weight is max-per-day, volume is sum-per-day.
 * Per Q5 user decision: volume is `Σ(reps × weight)`, NOT `set_number × reps × weight`.
 */
export interface ChartDataPoint {
  date: string; // YYYY-MM-DD (UTC, calendar day)
  weight: number; // kg
  volume: number; // kg
  /** Most reps in one set, as the records count them; what moves when an exercise is done without weight. */
  reps: number;
  /** Every rep of the day, both sides counted. */
  totalReps: number;
  /** Best estimated one-rep max of the day, kg (DR-0020); absent when no set allows an estimate. */
  e1rm?: number;
  /** Longest set and total time of the day, in seconds; only on a day with sets done by time. */
  seconds?: number;
  totalSeconds?: number;
  /** Metres covered that day; only when a cardio set noted its distance. */
  totalDistanceM?: number;
}

/**
 * Current streak across planned training days (planned rest days do not break
 * the streak) + total all-time completed workout days.
 * Per architecture readme.
 */
export interface Streak {
  current: number; // consecutive days ending today (or yesterday if no workout today)
  total: number; // all-time completed workouts
  /** Consecutive Monday-to-Sunday weeks that reached `weekTarget`; the current one counts once it does (DR-0044). */
  weeks: number;
  /** Training days per week of the active program; null without one (then one workout keeps the week). */
  weekTarget: number | null;
  /** Yesterday can be frozen (DR-0032: missed training day, streak to save, weekly freeze unused). */
  canFreeze: boolean;
  /** Frozen days, UTC YYYY-MM-DD, oldest first. */
  frozenDays: string[];
}

/**
 * One calendar day. `hasWorkout` is binary (true if any completed workout exists that day).
 * Per architecture readme.
 */
export interface CalendarDay {
  date: string; // YYYY-MM-DD (UTC)
  hasWorkout: boolean;
  /** The day's latest completed workout, so the calendar can open it. */
  workoutId?: string;
  /** How many workouts were finished that day, only when there were several. */
  workouts?: number;
}

// ---------- Use case inputs ----------

export interface GetExerciseListInput {
  userId: string;
}

export interface GetExerciseHistoryInput {
  userId: string;
  exerciseId: string;
  range: DateRange;
  /** IANA name of the person's time zone, which decides the day (DR-0046); UTC when absent. */
  timeZone?: string;
}

export interface GetCalendarDataInput {
  userId: string;
  /** Number of past days to return (default 28 per CalendarRules). */
  days?: number;
  /** IANA name of the person's time zone, which decides the day (DR-0046); UTC when absent. */
  timeZone?: string;
}

export interface GetStreakInput {
  userId: string;
  /** IANA name of the person's time zone, which decides the day (DR-0046); UTC when absent. */
  timeZone?: string;
}

export interface FreezeStreakInput {
  userId: string;
  /** IANA name of the person's time zone, which decides the day (DR-0046); UTC when absent. */
  timeZone?: string;
}
