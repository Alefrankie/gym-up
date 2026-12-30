import { z } from 'zod';
import { idSchema } from './common';

/** Muscle taxonomy (ADR-017, Hevy list). */
export const MUSCLE_GROUPS = [
  'abdominals',
  'abductors',
  'adductors',
  'biceps',
  'calves',
  'cardio',
  'chest',
  'forearms',
  'full_body',
  'glutes',
  'hamstrings',
  'lats',
  'lower_back',
  'neck',
  'quadriceps',
  'shoulders',
  'traps',
  'triceps',
  'upper_back',
  'other',
] as const;
export const muscleGroupSchema = z.enum(MUSCLE_GROUPS);
export type MuscleGroup = z.infer<typeof muscleGroupSchema>;

/** `pull_up_bar` is its own category: hanging work needs a bar, unlike floor and parallel-bar bodyweight work. */
export const EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'pull_up_bar', 'kettlebell', 'band', 'other'] as const;
export const equipmentSchema = z.enum(EQUIPMENT);
export type Equipment = z.infer<typeof equipmentSchema>;

export const EXERCISE_TYPES = ['weight_reps', 'bodyweight_reps', 'duration', 'distance_duration'] as const;
export const exerciseTypeSchema = z.enum(EXERCISE_TYPES);
export type ExerciseType = z.infer<typeof exerciseTypeSchema>;

/**
 * Training-style collections an exercise belongs to, independent of the equipment it needs: a pull-up is
 * calisthenics and still requires a bar. A list, so more collections can join `calisthenics` later.
 */
export const EXERCISE_STYLES = ['calisthenics', 'mobility'] as const;
export const exerciseStyleSchema = z.enum(EXERCISE_STYLES);
export type ExerciseStyle = z.infer<typeof exerciseStyleSchema>;

export const libraryExerciseDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  primaryMuscle: z.string(),
  secondaryMuscles: z.array(z.string()),
  equipment: z.string(),
  exerciseType: z.string(),
  /** Style collections this exercise belongs to; absent in payloads cached before collections existed. */
  styles: z.array(z.string()).default([]),
  instructions: z.string().nullable(),
  videoUrl: z.string().nullable(),
  /** `true` for exercises created by a user (editable by the owner only). */
  isCustom: z.boolean(),
  ownerId: z.string().nullable(),
  isArchived: z.boolean(),
  /** Worked one arm or one leg at a time (DR-0040). Absent in payloads cached before it existed. */
  isUnilateral: z.boolean().default(false),
  /** Starred by the caller (DR-0041); list responses only, absent in older caches. */
  isFavorite: z.boolean().default(false),
  /** Day the caller last logged it (ISO), or null; list responses only. */
  lastUsedAt: z.string().nullish(),
});
export type LibraryExerciseDto =z.infer<typeof libraryExerciseDtoSchema>;

export const libraryExerciseListResponseSchema = z.object({ items: z.array(libraryExerciseDtoSchema) });
export type LibraryExerciseListResponse = z.infer<typeof libraryExerciseListResponseSchema>;

export const MAX_SECONDARY_MUSCLES = 5;

/** Other members open these links: only web addresses, never `javascript:` or the like. */
export const isWebUrl = (url: string | null | undefined): url is string => /^https?:\/\//i.test(url ?? '');

const exerciseFields = {
  name: z.string().trim().min(2).max(60),
  primaryMuscle: muscleGroupSchema,
  secondaryMuscles: z.array(muscleGroupSchema).max(MAX_SECONDARY_MUSCLES).default([]),
  equipment: equipmentSchema,
  exerciseType: exerciseTypeSchema.default('weight_reps'),
  /** Opt-in: a custom exercise joins a collection only when its owner says so. */
  styles: z.array(exerciseStyleSchema).max(EXERCISE_STYLES.length).default([]),
  /** Worked one side at a time: its sets log reps per side (DR-0040). */
  isUnilateral: z.boolean().default(false),
  instructions: z.string().trim().max(2000).nullish(),
  videoUrl: z.string().trim().url().max(300).refine(isWebUrl).nullish(),
};

/** POST /exercises: custom exercise. Idempotent by the client `id` (ADR-025). */
export const createExerciseRequestSchema = z.object({ id: idSchema.optional(), ...exerciseFields });
export type CreateExerciseRequest = z.infer<typeof createExerciseRequestSchema>;

/** PUT /exercises/:id/favorite: star or unstar for the caller. Idempotent. */
export const setFavoriteExerciseRequestSchema = z.object({ favorite: z.boolean() });
export type SetFavoriteExerciseRequest = z.infer<typeof setFavoriteExerciseRequestSchema>;

/** GET / PUT /exercises/:id/note: private per-user pinned note (seat, grip, pulley). */
export const exerciseNoteSchema = z.object({ note: z.string().nullable() });
export type ExerciseNoteDto = z.infer<typeof exerciseNoteSchema>;
export const setExerciseNoteRequestSchema = z.object({ note: z.string().trim().max(300) });
export type SetExerciseNoteRequest = z.infer<typeof setExerciseNoteRequestSchema>;

/** PATCH /exercises/:id: owner only; at least one field. */
export const updateExerciseRequestSchema = z
  .object(exerciseFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });
export type UpdateExerciseRequest = z.infer<typeof updateExerciseRequestSchema>;
