// src/lib/contexts/workout-tracking/application/log-set.use-case.ts
//
// Use case: log a set (create or update).
//
// Per docs/architecture/contexts/workout-tracking/readme.md Use Cases table
// (LogSetUseCase — was "planned", now implemented for story 2.4).
// Per docs/architecture/contexts/workout-tracking/flows/log-set.flow.md
// (Steps 2-3: user logs set → auto-save inserts/updates workout_entries).
//
// Returns a discriminated union so the caller can distinguish a freshly
// created entry from an updated one (useful for telemetry, UI feedback,
// and the auto-save module's onSuccess hook).
//
// Idempotency: if an entry already exists for (workoutId, exerciseId,
// setNumber), it is UPDATED. This enforces "one entry per set" at the
// application layer (per the parent spec invariant). The schema has no
// DB-level unique constraint on these columns (intentional, per the
// 2.2 decision — app-layer enforcement is the chosen pattern).
//
// Weight conversion (AC-2.4-08): the user types in their unit (kg or lbs).
// The use case converts to kg before persisting, per ADR-006.

import { ExerciseNotFoundError } from '@/lib/contexts/exercise-library/domain/exercise-library.repository';
import {
  WorkoutOwnershipError,
  type WorkoutRepository,
} from '../domain/workout.repository';
import { WorkoutEntryRules } from '../domain/workout-tracking.constants';
import type { WorkoutEntry } from '@db/schema';

export interface LogSetInput {
  userId: string;
  /** Client-generated id of the set (ADR-025). Used only when the set is created. */
  id?: string;
  workoutId: string;
  exerciseId: string;
  setNumber: number;
  /** Reps; for a unilateral exercise, the left side (DR-0040). */
  reps: number;
  /**
   * Right-side reps of a unilateral set (DR-0040). Kept only when the exercise is unilateral.
   * Null/undefined (an older client): a new set counts both sides equal; an edit keeps a split the
   * entry already had and otherwise follows `reps`.
   */
  repsRight?: number | null;
  weight: number;
  weightUnit: 'kg' | 'lbs';
  completed: boolean;
  notes: string | null;
  setType?: 'normal' | 'warmup' | 'drop' | 'failure';
  /** 0 for the set itself, 1, 2, 3… for each weight drop of a drop set (DR-0033). Defaults to 0. */
  dropIndex?: number;
  /**
   * Body weight captured by the client for a bodyweight set, already in kg (`weightUnit` does not
   * apply to it). Null/undefined keeps whatever the entry already had, so replaying an old queued
   * command, or editing from a device that knows nothing about it, never erases the capture.
   */
  bodyWeightKgAtSet?: number | null;
  /**
   * Time of the set in seconds (DR-0016). Kept only when the exercise is done by time. Null/undefined (an older client)
   * keeps whatever the entry already had.
   */
  durationSeconds?: number | null;
  /** Distance of a cardio set in metres (DR-0016), dropped on any other exercise. Null clears it; undefined (an older client) keeps what the entry had. */
  distanceM?: number | null;
}

export type LogSetResult =
  | { kind: 'created'; entry: WorkoutEntry }
  | { kind: 'updated'; entry: WorkoutEntry };

/**
 * Thrown when the input fails one of the validation rules
 * (WorkoutEntryRules.MinReps/MaxReps, MinWeight/MaxWeight,
 * MaxSetsPerExercise, MaxNotesLength).
 */
export class LogSetValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LogSetValidationError';
  }
}

/**
 * Thrown when the workoutId does not correspond to any workout in the
 * database. The endpoint maps this to HTTP 404.
 */
export class WorkoutNotFoundError extends Error {
  constructor(public readonly workoutId: string) {
    super(`Workout not found: ${workoutId}`);
    this.name = 'WorkoutNotFoundError';
  }
}

// Conversion factor: 1 lb = 0.453592 kg (per ADR-006).
const LBS_TO_KG = 0.453592;

export class LogSetUseCase {
  constructor(private readonly workoutRepository: WorkoutRepository) {}

  private kilos(input: LogSetInput): number {
    return input.weightUnit === 'lbs' ? input.weight * LBS_TO_KG : input.weight;
  }

  async execute(input: LogSetInput): Promise<LogSetResult> {
    // 1. Validate inputs.
    this.validate(input);

    // 2. Verify workout ownership.
    const workout = await this.workoutRepository.findById(input.workoutId);
    if (!workout) {
      throw new WorkoutNotFoundError(input.workoutId);
    }
    if (workout.userId !== input.userId) {
      throw new WorkoutOwnershipError(input.workoutId, input.userId);
    }

    // 3. Convert weight to kg if user is on lbs.
    const weightKg = this.kilos(input);

    // 4. Find existing entry for (workoutId, exerciseId, setNumber, dropIndex).
    const allEntries = await this.workoutRepository.findEntries(input.workoutId);
    const existing = allEntries.find(
      (e) => e.exerciseId === input.exerciseId && e.setNumber === input.setNumber && e.dropIndex === (input.dropIndex ?? 0),
    );

    // 5. A body weight belongs only to a lift where the lifter's own mass is part of the load. On
    // anything else the capture is dropped — a wrong field must not fail the set, and the row keeps
    // whatever it already had, so nothing written before this guard is rewritten here.
    const type =
      input.bodyWeightKgAtSet != null || input.durationSeconds != null || input.distanceM != null ? await this.workoutRepository.getExerciseType(input.exerciseId) : undefined;
    const captured = input.bodyWeightKgAtSet != null && type === 'bodyweight_reps' ? input.bodyWeightKgAtSet : null;
    // A time belongs only to an exercise done by time, with the same care: a wrong field never fails the set.
    const seconds = input.durationSeconds != null && (type === 'duration' || type === 'distance_duration') ? input.durationSeconds : (existing?.durationSeconds ?? null);

    const distance = input.distanceM === undefined ? (existing?.distanceM ?? null) : type === 'distance_duration' ? input.distanceM : null;

    // 6. Per-side reps belong only to a unilateral exercise (DR-0040); a bilateral set stores null.
    let repsRight: number | null = null;
    if (await this.workoutRepository.isUnilateral(input.exerciseId)) {
      const keptSplit = existing && existing.repsRight !== null && existing.repsRight !== existing.reps;
      repsRight = input.repsRight ?? (keptSplit ? existing.repsRight : input.reps);
    }

    // 7. Update or create.
    if (existing) {
      const updated = await this.workoutRepository.updateEntry(
        existing.id,
        {
          reps: input.reps,
          repsRight,
          weight: weightKg,
          completed: input.completed,
          notes: input.notes,
          setType: input.setType ?? existing.setType,
          // The first capture wins: a profile that changed later must not rewrite history.
          bodyWeightKgAtSet: existing.bodyWeightKgAtSet ?? captured,
          durationSeconds: seconds,
          distanceM: distance,
        },
        input.userId,
      );
      return { kind: 'updated', entry: updated };
    } else {
      const adding = this.workoutRepository.addEntry(
        input.workoutId,
        {
          ...(input.id ? { id: input.id } : {}),
          exerciseId: input.exerciseId,
          setNumber: input.setNumber,
          dropIndex: input.dropIndex ?? 0,
          reps: input.reps,
          repsRight,
          weight: weightKg,
          completed: input.completed,
          notes: input.notes,
          setType: input.setType ?? 'normal',
          bodyWeightKgAtSet: captured,
          durationSeconds: seconds,
          distanceM: distance,
        },
        input.userId,
      );
      const created = await adding.catch(async (err: unknown) => {
        // Said as what it is: the app keeps sending a set again after a server error, and the ones behind it wait.
        if ((await this.workoutRepository.getExerciseType(input.exerciseId)) === undefined) throw new ExerciseNotFoundError(input.exerciseId);
        throw err;
      });
      return { kind: 'created', entry: created };
    }
  }

  private validate(input: LogSetInput): void {
    if (
      !Number.isInteger(input.setNumber) ||
      input.setNumber < 1 ||
      input.setNumber > WorkoutEntryRules.MaxSetsPerExercise
    ) {
      throw new LogSetValidationError(
        `setNumber out of range: ${input.setNumber} (must be 1..${WorkoutEntryRules.MaxSetsPerExercise})`,
      );
    }
    if (
      !Number.isInteger(input.reps) ||
      input.reps < WorkoutEntryRules.MinReps ||
      input.reps > WorkoutEntryRules.MaxReps
    ) {
      throw new LogSetValidationError(
        `reps out of range: ${input.reps} (must be ${WorkoutEntryRules.MinReps}..${WorkoutEntryRules.MaxReps})`,
      );
    }
    // One side may fail completely (0), so the right side starts at 0; the left keeps the set's own minimum.
    const right = input.repsRight;
    if (right !== undefined && right !== null && (!Number.isInteger(right) || right < 0 || right > WorkoutEntryRules.MaxReps)) {
      throw new LogSetValidationError(`repsRight out of range: ${right} (must be 0..${WorkoutEntryRules.MaxReps})`);
    }
    if (
      input.weight < WorkoutEntryRules.MinWeight ||
      this.kilos(input) > WorkoutEntryRules.MaxWeight
    ) {
      throw new LogSetValidationError(
        `weight out of range: ${input.weight} ${input.weightUnit} (must be ${WorkoutEntryRules.MinWeight}..${WorkoutEntryRules.MaxWeight} kg)`,
      );
    }
    const drop = input.dropIndex ?? 0;
    if (!Number.isInteger(drop) || drop < 0 || drop > WorkoutEntryRules.MaxDropsPerSet) {
      throw new LogSetValidationError(
        `dropIndex out of range: ${drop} (must be 0..${WorkoutEntryRules.MaxDropsPerSet})`,
      );
    }
    if (drop > 0 && input.setType !== undefined && input.setType !== 'drop') {
      throw new LogSetValidationError('only a drop set has drops');
    }
    // Same range the profile accepts: a captured body weight outside it is a bad client, not a lifter.
    const body = input.bodyWeightKgAtSet;
    if (body !== undefined && body !== null && (body < 25 || body > 300)) {
      throw new LogSetValidationError(
        `bodyWeightKgAtSet out of range: ${body} (must be 25..300)`,
      );
    }
    const seconds = input.durationSeconds;
    if (seconds !== undefined && seconds !== null && (!Number.isInteger(seconds) || seconds < 1 || seconds > WorkoutEntryRules.MaxSeconds)) {
      throw new LogSetValidationError(`durationSeconds out of range: ${seconds} (must be 1..${WorkoutEntryRules.MaxSeconds})`);
    }
    const metres = input.distanceM;
    if (metres !== undefined && metres !== null && !(metres >= 1 && metres <= WorkoutEntryRules.MaxDistanceM)) {
      throw new LogSetValidationError(`distanceM out of range: ${metres} (must be 1..${WorkoutEntryRules.MaxDistanceM})`);
    }
    if (input.notes !== null && input.notes.length > WorkoutEntryRules.MaxNotesLength) {
      throw new LogSetValidationError(
        `notes too long: ${input.notes.length} (max ${WorkoutEntryRules.MaxNotesLength})`,
      );
    }
  }
}
