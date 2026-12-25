import type { RoutineExerciseDto, SetPlan } from '@gym-up/contracts';

/** Most sets one exercise can have in a plan. */
const MAX_SETS = 20;

const planOf = (e: RoutineExerciseDto): SetPlan =>
  e.sets?.length ? e.sets : Array.from({ length: e.targetSets }, () => ({ reps: e.targetReps, type: 'normal' as const }));

/**
 * A live workout knows its sets by exercise, so a routine that lists the same exercise twice becomes one exercise
 * with the sets of both, in order. The editor no longer lets that happen, but older routines may have it.
 */
export function mergeRepeated(exercises: RoutineExerciseDto[]): RoutineExerciseDto[] {
  if (new Set(exercises.map((e) => e.exerciseId)).size === exercises.length) return exercises;
  const merged = new Map<string, RoutineExerciseDto>();
  for (const e of exercises) {
    const first = merged.get(e.exerciseId);
    if (!first) {
      merged.set(e.exerciseId, e);
      continue;
    }
    const sets = [...planOf(first), ...planOf(e)].slice(0, MAX_SETS);
    merged.set(e.exerciseId, { ...first, sets, targetSets: sets.length });
  }
  return [...merged.values()];
}
