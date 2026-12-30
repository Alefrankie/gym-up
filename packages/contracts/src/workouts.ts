import { z } from 'zod';
import { MAX_SET_DISTANCE_M, MAX_SET_SECONDS, idSchema, isoDateSchema, setPlanSchema, setTypeSchema, weightUnitSchema } from './common';
import { PROGRAM_LIMITS } from './programs';

/**
 * Body weight of the profile when the set was logged, in kg. Only bodyweight sets carry it; it is a
 * snapshot, never recomputed, and `null` when the profile has no body weight. It never replaces
 * `weight`, which stays the external load (added weight).
 */
const bodyWeightAtSetSchema = z.number().min(25).max(300).nullable().default(null);

export const workoutStatusSchema = z.enum(['in_progress', 'completed']);
export type WorkoutStatus = z.infer<typeof workoutStatusSchema>;

export const workoutSchema = z.object({
  id: idSchema,
  userId: idSchema,
  routineDayId: z.string(),
  workoutDate: isoDateSchema,
  status: workoutStatusSchema,
  startedAt: isoDateSchema,
  completedAt: isoDateSchema.nullable(),
});
export type WorkoutDto = z.infer<typeof workoutSchema>;

/** System routine & day backing a quick free-form workout with no predefined plan (offline-first, no schema migration). */
export const FREE_SESSION_ROUTINE_ID = 'free-session';
export const FREE_SESSION_DAY_ID = 'free-session-day';

/** Start (or continue) a workout. Idempotent by `id` (ADR-025). */
export const startWorkoutRequestSchema = z.object({
  /** Client-generated id; replaying the same command never creates a second workout. */
  id: idSchema,
  routineDayId: z.string().min(1),
  /** When set, the call continues an existing workout instead of creating one. */
  existingWorkoutId: idSchema.optional(),
  /** Log a workout done on an earlier day (YYYY-MM-DD, up to 60 days back). Omitted = today. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type StartWorkoutRequest = z.infer<typeof startWorkoutRequestSchema>;

export const workoutEntrySchema = z.object({
  id: idSchema,
  workoutId: idSchema,
  exerciseId: z.string(),
  setNumber: z.number().int().min(1),
  /** Reps; for a unilateral exercise, the left side (DR-0040). */
  reps: z.number().int().min(1).max(100),
  /** Right-side reps of a unilateral set; null for bilateral sets and older rows. */
  repsRight: z.number().int().min(0).max(100).nullish(),
  /** External load (added weight) in kg (ADR-006). Not the lifter's own body weight. */
  weight: z.number().min(0).max(500),
  completed: z.boolean(),
  notes: z.string().max(500).nullable(),
  setType: setTypeSchema.default('normal'),
  /** 0 for the set itself, 1, 2, 3… for each weight drop of a drop set (DR-0033). */
  dropIndex: z.number().int().min(0).max(5).default(0),
  /** Body weight captured when the set was logged; null outside bodyweight sets. */
  bodyWeightKgAtSet: bodyWeightAtSetSchema,
  /** Time of a set of an exercise done by time (DR-0016); its `reps` is then 1 and counts for nothing. */
  durationSeconds: z.number().int().nullish(),
  /** Distance of a cardio set, in metres; null when it was not noted. */
  distanceM: z.number().nullish(),
  createdAt: isoDateSchema,
});
export type WorkoutEntryDto = z.infer<typeof workoutEntrySchema>;

/** Log or edit one set. Idempotent upsert by `id` (ADR-025). */
export const upsertSetRequestSchema = z.object({
  id: idSchema,
  exerciseId: z.string().min(1),
  setNumber: z.number().int().min(1).max(PROGRAM_LIMITS.maxSets),
  /** Reps; for a unilateral exercise, the left side (DR-0040). */
  reps: z.number().int().min(1).max(100),
  /**
   * Right-side reps of a unilateral set (DR-0040). The API keeps it only when the exercise is unilateral.
   * Absent (an older client) leaves whatever the entry already had; a new unilateral set without it
   * counts both sides equal.
   */
  repsRight: z.number().int().min(0).max(100).nullish(),
  /** External load (added weight) as typed by the user, in `weightUnit`; the API converts to kg. */
  weight: z.number().min(0),
  weightUnit: weightUnitSchema,
  completed: z.boolean().default(true),
  notes: z.string().max(500).nullable().default(null),
  setType: setTypeSchema.default('normal'),
  /** 0 for the set itself, 1, 2, 3… for each weight drop of a drop set (DR-0033). */
  dropIndex: z.number().int().min(0).max(5).default(0),
  /**
   * Body weight captured by the client for a bodyweight set, always in kg (`weightUnit` does not
   * apply to it). Replaying a queued set sends the value captured back then; null or absent (an
   * older client) leaves whatever the entry already had.
   */
  bodyWeightKgAtSet: z.number().min(25).max(300).nullish(),
  /**
   * Time of the set in seconds, for an exercise done by time (DR-0016); send `reps` 1 with it. The API drops it on any
   * other exercise. Absent (an older client) leaves whatever the entry already had.
   */
  durationSeconds: z.number().int().min(1).max(MAX_SET_SECONDS).nullish(),
  /**
   * Distance of a cardio set in metres (DR-0016). Never required: many machines do not show it. Null clears it; absent (an
   * older client) leaves whatever the entry already had. The API drops it on any other exercise.
   */
  distanceM: z.number().min(1).max(MAX_SET_DISTANCE_M).nullish(),
});
export type UpsertSetRequest = z.infer<typeof upsertSetRequestSchema>;

/** One set joined with its exercise, as shown on the workout screen and in history detail. */
export const workoutDetailEntrySchema = z.object({
  id: idSchema,
  exerciseId: z.string(),
  exerciseName: z.string(),
  muscleGroup: z.string(),
  /** How the exercise is measured, so a session rebuilt from the detail still knows a bodyweight one. */
  exerciseType: z.string().default('weight_reps'),
  /** Worked one side at a time: sets carry `repsRight` (DR-0040). Absent in older caches. */
  isUnilateral: z.boolean().default(false),
  setNumber: z.number().int().min(1),
  /** Reps; for a unilateral exercise, the left side. */
  reps: z.number().int(),
  /** Right-side reps of a unilateral set; null for bilateral sets and older rows. */
  repsRight: z.number().int().nullish(),
  /** External load (added weight) in kg (ADR-006). */
  weight: z.number(),
  completed: z.boolean(),
  notes: z.string().nullable(),
  setType: setTypeSchema.default('normal'),
  /** 0 for the set itself, 1, 2, 3… for each weight drop of a drop set (DR-0033). */
  dropIndex: z.number().int().min(0).max(5).default(0),
  /** Body weight captured when the set was logged; null outside bodyweight sets. */
  bodyWeightKgAtSet: bodyWeightAtSetSchema,
  /** Time of the set in seconds; null when it was counted in reps. */
  durationSeconds: z.number().int().nullish(),
  /** Distance of a cardio set, in metres; null when it was not noted. */
  distanceM: z.number().nullish(),
});
export type WorkoutDetailEntryDto = z.infer<typeof workoutDetailEntrySchema>;

export const workoutDetailSchema = z.object({
  workout: workoutSchema,
  entries: z.array(workoutDetailEntrySchema),
  /** The routine's name, so a workout opened from the history has its title. Older servers do not send it. */
  routineDayName: z.string().optional(),
});
export type WorkoutDetailDto = z.infer<typeof workoutDetailSchema>;

export const workoutHistoryItemSchema = z.object({
  id: idSchema,
  workoutDate: isoDateSchema,
  routineDayName: z.string(),
  exerciseCount: z.number().int(),
  /** Sum of reps x weight over completed entries, in kg. */
  totalVolume: z.number(),
  /** Every rep of the working sets, both sides counted: what a session without weight adds up to. */
  totalReps: z.number().optional(),
  /** Seconds of the working sets done by time (planks, cardio). */
  totalSeconds: z.number().optional(),
  /** Completed warm-up, drop and to-failure sets. */
  warmupSets: z.number().int().default(0),
  dropSets: z.number().int().default(0),
  failureSets: z.number().int().default(0),
  status: workoutStatusSchema,
  /** Start to finish, in seconds; null while in progress. */
  durationSeconds: z.number().int().nullable().optional(),
});
export type WorkoutHistoryItemDto = z.infer<typeof workoutHistoryItemSchema>;

export const workoutHistoryResponseSchema = z.object({
  items: z.array(workoutHistoryItemSchema),
  currentPage: z.number().int(),
  totalPages: z.number().int(),
});
export type WorkoutHistoryResponse = z.infer<typeof workoutHistoryResponseSchema>;

export const workoutExportRowSchema = z.object({
  workoutId: idSchema,
  workoutDate: isoDateSchema,
  routineName: z.string(),
  status: workoutStatusSchema,
  durationSeconds: z.number().int().nullable(),
  exerciseName: z.string(),
  setNumber: z.number().int(),
  dropIndex: z.number().int(),
  setType: setTypeSchema,
  weightKg: z.number(),
  reps: z.number().int(),
  repsRight: z.number().int().nullable(),
  durationSetSeconds: z.number().int().nullable(),
  distanceM: z.number().int().nullable(),
  completed: z.boolean(),
});
export type WorkoutExportRowDto = z.infer<typeof workoutExportRowSchema>;

export const workoutExportResponseSchema = z.object({
  exportedAt: isoDateSchema,
  rows: z.array(workoutExportRowSchema),
});
export type WorkoutExportResponse = z.infer<typeof workoutExportResponseSchema>;

/** Result of starting (or resuming) a workout. */
export const startWorkoutResponseSchema = z.object({
  kind: z.enum(['started', 'resumed']),
  workout: workoutSchema,
});
export type StartWorkoutResponse = z.infer<typeof startWorkoutResponseSchema>;

/** Best set and working sets of the previous session, with weights in kg; `seconds` on sets done by time, `distanceM` on cardio that noted it. */
export const lastPerformanceSchema = z.object({
  weight: z.number(),
  reps: z.number().int(),
  seconds: z.number().int().optional(),
  distanceM: z.number().optional(),
  date: z.string(),
  sets: z.array(z.object({ reps: z.number().int(), weight: z.number(), seconds: z.number().int().optional(), distanceM: z.number().optional() })).optional(),
  record: z.object({ weight: z.number(), reps: z.number().int(), seconds: z.number().int().optional(), distanceM: z.number().optional(), date: z.string() }).optional(),
}).nullable();

export const routineExerciseSchema = z.object({
  id: z.string(),
  exerciseId: z.string(),
  exerciseName: z.string(),
  muscleGroup: z.string(),
  secondaryMuscles: z.array(z.string()).optional(),
  equipment: z.string().optional(),
  /** How the exercise is measured; `bodyweight_reps` is what makes the workout screen capture body weight. */
  type: z.string().optional(),
  /** Worked one side at a time: the workout screen logs reps per side (DR-0040). */
  isUnilateral: z.boolean().optional(),
  targetSets: z.number().int(),
  targetReps: z.number().int(),
  exerciseOrder: z.number().int(),
  /** Best set of the last session with this exercise (weight in kg); null when there is none yet. */
  last: lastPerformanceSchema.optional(),
  warmupSets: z.number().int().optional(),
  restSeconds: z.number().int().nullable().optional(),
  /** Reps and kind of each set; absent means `targetSets` normal sets of `targetReps`. */
  sets: setPlanSchema.nullable().optional(),
});
export type RoutineExerciseDto = z.infer<typeof routineExerciseSchema>;

export const dayOptionSchema = z.object({
  dayNumber: z.number().int(),
  dayName: z.string(),
  focus: z.string(),
});

/** What the dashboard shows for today (GET /workouts/today). */
export const todayWorkoutResponseSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('no_routine') }),
  z.object({
    kind: z.literal('rest_day'),
    dayOptions: z.array(dayOptionSchema),
    weightUnit: weightUnitSchema,
  }),
  z.object({
    kind: z.literal('workout_day'),
    routineDay: z.object({ id: z.string(), dayNumber: z.number().int(), dayName: z.string(), focus: z.string() }),
    exercises: z.array(routineExerciseSchema),
    workoutStatus: z.enum(['not_started', 'in_progress', 'completed']),
    existingWorkoutId: z.string().nullable(),
    weightUnit: weightUnitSchema,
    dayNumber: z.number().int(),
    programName: z.string().optional(),
    /** Workouts completed this week (Monday to Sunday) against the routines in the program. */
    week: z.object({ done: z.number().int(), target: z.number().int() }).optional(),
  }),
]);
export type TodayWorkoutResponse = z.infer<typeof todayWorkoutResponseSchema>;
