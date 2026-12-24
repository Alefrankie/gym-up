import { z } from 'zod';

export const exerciseSchema = z.object({
  id: z.string(),
  name: z.string(),
  muscleGroup: z.string(),
});
export type ExerciseDto = z.infer<typeof exerciseSchema>;

export const dateRangeSchema = z.enum(['7d', '30d', 'all']);
export type DateRange = z.infer<typeof dateRangeSchema>;

/** One day of an exercise's history. Both values are in kg. */
export const chartPointSchema = z.object({
  /** YYYY-MM-DD (UTC calendar day). */
  date: z.string(),
  /** Heaviest set of the day. */
  weight: z.number(),
  /** Sum of reps x weight over the day. */
  volume: z.number(),
});
export type ChartPointDto = z.infer<typeof chartPointSchema>;

export const streakSchema = z.object({
  /** Consecutive days with a workout, ending today (or yesterday if none today). */
  current: z.number().int(),
  /** All-time completed workouts. */
  total: z.number().int(),
  /** Weeks in a row (Monday to Sunday) that reached `weekTarget`; the current week counts once it does (DR-0044). */
  weeks: z.number().int().default(0),
  /** Training days a week asks for: the active program's planned days, or its number of routines. */
  weekTarget: z.number().int().min(1).max(7).nullable().default(null),
  /** Yesterday is a missed training day that can be frozen (1 per week, DR-0032). */
  canFreeze: z.boolean().default(false),
  /** Frozen days, YYYY-MM-DD (UTC). */
  frozenDays: z.array(z.string()).default([]),
});
export type StreakDto = z.infer<typeof streakSchema>;

export const calendarDaySchema = z.object({
  date: z.string(),
  hasWorkout: z.boolean(),
  workoutId: z.string().optional(),
});
export type CalendarDayDto = z.infer<typeof calendarDaySchema>;

export const exerciseListResponseSchema = z.array(exerciseSchema);
export const exerciseHistoryResponseSchema = z.array(chartPointSchema);
export const calendarResponseSchema = z.array(calendarDaySchema);
