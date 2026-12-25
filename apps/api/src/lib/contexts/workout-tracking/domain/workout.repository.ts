// src/lib/contexts/workout-tracking/domain/workout.repository.ts
//
// Abstract contract for workout persistence.
//
// Per ADR-007 + ADR-011: concrete classes `implements` this abstract class.
// Per ADR-004 (write-own / read-all): `update` and `delete` take a
// `currentUserId` and throw if the row belongs to a different user.
// Reads (find*) do NOT filter by userId — the public view lets every
// family member see everyone else's workouts.

import type {
  Workout,
  NewWorkout,
  WorkoutEntry,
  NewWorkoutEntry,
} from '@db/schema';
import type { WorkoutStatus } from './workout-tracking.constants';

/**
 * History list item (story 3.1). Derived from a workout + routine_day
 * + a sum/count over its entries. Returned by `getHistoryByUser` so
 * the page can render the list without an N+1 query per row.
 */
export interface WorkoutHistoryItem {
  id: string;
  workoutDate: Date;
  routineDayName: string;
  exerciseCount: number;
  /** Completed sets by kind (normal sets are not counted here). */
  warmupSets: number;
  dropSets: number;
  failureSets: number;
  totalVolume: number; // kg — Σ(reps × weight) over completed entries (matches WorkoutSummary per Q4)
  /** Every rep of the working sets, both sides of a unilateral one. */
  totalReps: number;
  /** Seconds of the working sets done by time (DR-0016). */
  totalSeconds: number;
  status: WorkoutStatus;
  /** Seconds from start to finish; null while in progress. */
  durationSeconds: number | null;
}

/**
 * Detail entry enriched with exercise metadata (story 3.1). Returned
 * by `getEntriesWithExercises` so the expanded detail panel can show
 * the exercise name + muscle group alongside the set data. Ordered
 * by (exercise_id, set_number) — same as `findEntries`.
 */
export interface WorkoutDetailEntry {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  /** `weight_reps` | `bodyweight_reps` | `duration` | `distance_duration` (exercises.exercise_type). */
  exerciseType: string;
  /** Worked one side at a time (DR-0040). */
  isUnilateral: boolean;
  setNumber: number;
  /** Reps; for a unilateral exercise, the left side. */
  reps: number;
  /** Right-side reps of a unilateral set; null for bilateral sets and older rows. */
  repsRight: number | null;
  weight: number; // kg — external load (added weight)
  completed: boolean;
  notes: string | null;
  setType: 'normal' | 'warmup' | 'drop' | 'failure';
  /** 0 for the set itself, 1, 2, 3… for each weight drop of a drop set (DR-0033). */
  dropIndex: number;
  /** Body weight when the set was logged (kg); null outside bodyweight sets and on older rows. */
  bodyWeightKgAtSet: number | null;
  /** Time of the set in seconds; null when it was counted in reps. */
  durationSeconds: number | null;
  /** Distance of a cardio set in metres; null when it was not noted. */
  distanceM: number | null;
}

/**
 * Patch type for `update()`. Only mutable fields are exposed
 * (status and the two times are set via dedicated semantics, not arbitrary
 * patches, to keep the aggregate's invariants simple).
 */
export type WorkoutUpdate = Partial<
  Pick<Workout, 'status' | 'startedAt' | 'completedAt'>
>;

/**
 * Thrown when a write-own guard rejects a call because the row's owner
 * does not match `currentUserId`. Components should treat this as a
 * permission error and not retry.
 */
export class WorkoutOwnershipError extends Error {
  constructor(
    public readonly workoutId: string,
    public readonly currentUserId: string,
  ) {
    super(
      `Workout ${workoutId} does not belong to user ${currentUserId}`,
    );
    this.name = 'WorkoutOwnershipError';
  }
}

export abstract class WorkoutRepository {
  /**
   * Look up a workout by id. Read-all (no userId filter).
   * Returns `undefined` if not found.
   */
  abstract findById(id: string): Promise<Workout | undefined>;

  /**
   * Find the workout for a user on a given date (start-workout flow step 3).
   * `date` is a millisecond timestamp (matches `workouts.workout_date`).
   * Returns `undefined` if no workout exists for that day.
   */
  abstract findByUserAndDate(
    userId: string,
    date: Date,
    timeZone?: string,
  ): Promise<Workout | undefined>;

  /** Every workout of a user on a calendar day: a day may hold several, one per routine. */
  abstract findAllByUserAndDate(userId: string, date: Date, timeZone?: string): Promise<Workout[]>;

  /** Completed workouts of a user with `from <= workout_date < to`. */
  abstract countCompletedBetween(userId: string, from: Date, to: Date): Promise<number>;

  /**
   * Find any in-progress workout for a user (used for "resume"
   * functionality on the dashboard).
   */
  abstract findInProgressByUser(userId: string): Promise<Workout | undefined>;

  /**
   * Create a new workout. Throws on FK violation (e.g. unknown
   * routine_day_id) or uniqueness conflict (one workout per user/date).
   */
  abstract create(input: NewWorkout): Promise<Workout>;

  /**
   * Update a workout's status / completedAt. Throws `WorkoutOwnershipError`
   * if the workout belongs to a different user (write-own per ADR-004).
   * Throws a generic Error if the workout does not exist.
   */
  abstract update(
    id: string,
    patch: WorkoutUpdate,
    currentUserId: string,
  ): Promise<Workout>;

  /**
   * Delete a workout (cascades to workout_entries via FK). Throws
   * `WorkoutOwnershipError` on cross-user attempts.
   */
  abstract delete(id: string, currentUserId: string): Promise<void>;

  /**
   * Append a workout_entry (set log) to a workout. Throws
   * `WorkoutOwnershipError` if the workout belongs to a different user.
   * Used by the log-set flow (auto-save on checkmark). The `workoutId`
   * parameter is set explicitly from the function argument; the `input`
   * type omits `workoutId` so callers can't accidentally pass a
   * different value.
   */
  abstract addEntry(
    workoutId: string,
    input: Omit<NewWorkoutEntry, 'workoutId'>,
    currentUserId: string,
  ): Promise<WorkoutEntry>;

  /**
   * List all entries for a workout, ordered by (exercise_id, set_number).
   * Read-all (no ownership check).
   */
  abstract findEntries(workoutId: string): Promise<WorkoutEntry[]>;

  /**
   * Update a workout entry's mutable fields. Throws `WorkoutOwnershipError`
   * if the entry belongs to a different user. Throws a generic Error if the
   * entry does not exist. Used by `LogSetUseCase` for the upsert path
   * (story 2.4).
   */
  abstract updateEntry(
    id: string,
    patch: WorkoutEntryPatch,
    currentUserId: string,
  ): Promise<WorkoutEntry>;

  /**
   * Get a paginated slice of the user's workout history, ordered by
   * `workout_date` DESC (newest first). Returns denormalized items
   * (with `routineDayName`, `exerciseCount`, `totalVolume`) so the
   * history page can render a list without an N+1 query per row.
   * Includes both `in_progress` and `completed` workouts (Q2).
   *
   * Per ADR-004: this is user-scoped (read-own) — the history list
   * only shows the requesting user's workouts. The `findById` family
   * view (read-all) is preserved for the detail panel's ownership
   * guard at the use-case layer.
   */
  abstract getHistoryByUser(
    userId: string,
    limit: number,
    offset: number,
  ): Promise<WorkoutHistoryItem[]>;

  /**
   * Total count of workouts for a user (for pagination metadata).
   * Same scope as `getHistoryByUser` (user-scoped).
   */
  abstract getHistoryCountByUser(userId: string): Promise<number>;

  /** The name of a routine day, as stored. */
  abstract getRoutineDayName(routineDayId: string): Promise<string | undefined>;

  /**
   * List all entries for a workout with exercise metadata joined in
   * (name + muscleGroup). Ordered by (exercise_id, set_number) — same
   * as `findEntries`. Used by the history detail panel.
   * Read-all (no ownership check; the use case guards `userId`).
   */
  abstract getEntriesWithExercises(
    workoutId: string,
  ): Promise<WorkoutDetailEntry[]>;

  /**
   * `exercises.exercise_type` of one exercise (`weight_reps`, `bodyweight_reps`, ...), or
   * `undefined` when the id is unknown. Used to refuse a body-weight capture on a lift where the
   * lifter's own mass is not part of the load.
   */
  abstract getExerciseType(exerciseId: string): Promise<string | undefined>;

  /** Whether the exercise is worked one side at a time (DR-0040); `false` for an unknown id. */
  abstract isUnilateral(exerciseId: string): Promise<boolean>;
}

/**
 * Patch type for `updateEntry()`. Only mutable fields are exposed
 * (the id, workoutId, exerciseId, and setNumber are immutable — they
 * define the entry's identity).
 */
export type WorkoutEntryPatch = Partial<
  Pick<
    WorkoutEntry,
    'reps' | 'repsRight' | 'weight' | 'completed' | 'notes' | 'setType' | 'bodyWeightKgAtSet' | 'durationSeconds' | 'distanceM'
  >
>;

