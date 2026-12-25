import { z } from 'zod';

export const exerciseSchema = z.object({
  id: z.string(),
  name: z.string(),
  muscleGroup: z.string(),
});
export type ExerciseDto = z.infer<typeof exerciseSchema>;

export const dateRangeSchema = z.enum(['7d', '30d', 'all']);
export type DateRange = z.infer<typeof dateRangeSchema>;

/** One day of an exercise's history. Weight and volume are in kg. */
export const chartPointSchema = z.object({
  /** YYYY-MM-DD (UTC calendar day). */
  date: z.string(),
  /** Heaviest set of the day. */
  weight: z.number(),
  /** Sum of reps x weight over the day. */
  volume: z.number(),
  /** Most reps in one set (the weaker side of a unilateral one): the mark of an exercise done without weight. */
  reps: z.number().optional(),
  /** Every rep of the day, both sides counted. */
  totalReps: z.number().optional(),
  /** Best estimated one-rep max of the day, kg (Epley, sets of 12 reps or fewer); absent without such a set. */
  e1rm: z.number().optional(),
  /** Longest set and total time of the day, in seconds; only when it had sets done by time. */
  seconds: z.number().optional(),
  totalSeconds: z.number().optional(),
  /** Metres covered in the day's cardio sets; only when one noted its distance. */
  totalDistanceM: z.number().optional(),
});
export type ChartPointDto = z.infer<typeof chartPointSchema>;

/** The best set of an exercise (DR-0020): the heaviest, or the one with most reps when it was done without weight. */
export const personalRecordSchema = z.object({
  exerciseId: z.string(),
  name: z.string(),
  muscleGroup: z.string(),
  equipment: z.string().nullable(),
  /** kg; 0 for a set done without added weight. */
  weight: z.number(),
  reps: z.number().int(),
  /** Time of the set in seconds, for an exercise done by time; null when it was counted in reps. */
  seconds: z.number().int().nullish(),
  /** First day it was reached, YYYY-MM-DD (UTC). */
  date: z.string(),
  /** Best estimated one-rep max, kg (Epley, sets of 12 reps or fewer). */
  e1rm: z.number().nullable(),
  /** It beat an earlier mark; false the first day an exercise is done, when everything would be a record. */
  improved: z.boolean(),
});
export type PersonalRecordDto = z.infer<typeof personalRecordSchema>;
export const personalRecordsResponseSchema = z.array(personalRecordSchema);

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
  /** How many workouts were finished that day, sent only when there were several. */
  workouts: z.number().int().optional(),
});
export type CalendarDayDto = z.infer<typeof calendarDaySchema>;

export const exerciseListResponseSchema = z.array(exerciseSchema);
export const exerciseHistoryResponseSchema = z.array(chartPointSchema);
export const calendarResponseSchema = z.array(calendarDaySchema);
