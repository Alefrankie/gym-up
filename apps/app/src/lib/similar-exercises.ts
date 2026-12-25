import type { LibraryExerciseDto } from '@gym-up/contracts';
import { movementFor } from '#lib/movement';

const patternOf = (e: LibraryExerciseDto) => movementFor(e.name, { primary: e.primaryMuscle, equipment: e.equipment })?.pattern;
const isStretch = (pattern: string | undefined) => !!pattern?.startsWith('stretch');

/**
 * What can stand in for `target` when its machine is taken: the same muscle or the same movement, closest first.
 * Among equals, what the person already does comes before what they never tried.
 */
export function similarExercises(all: readonly LibraryExerciseDto[], target: LibraryExerciseDto, taken: ReadonlySet<string> = new Set(), limit = 5): LibraryExerciseDto[] {
  const pattern = patternOf(target);
  const worked = new Set([target.primaryMuscle, ...target.secondaryMuscles]);
  const closeness = (e: LibraryExerciseDto): number => {
    const own = patternOf(e);
    const sameMuscle = e.primaryMuscle === target.primaryMuscle;
    const sameMove = own === pattern;
    if ((!sameMuscle && !sameMove) || isStretch(own) !== isStretch(pattern)) return 0;
    const muscles = [e.primaryMuscle, ...e.secondaryMuscles];
    const shared = muscles.filter((m) => worked.has(m)).length / new Set([...worked, ...muscles]).size;
    return (
      (sameMuscle ? 3 : 0) +
      (sameMove ? 3 : 0) +
      2 * shared +
      (e.exerciseType === target.exerciseType ? 1 : 0) +
      (e.lastUsedAt || e.isFavorite ? 0.75 : 0) +
      (e.isUnilateral === target.isUnilateral ? 0.25 : 0)
    );
  };
  const ranked = all
    .filter((e) => e.id !== target.id && !taken.has(e.id))
    .map((e) => ({ e, score: closeness(e) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.e);
  // Another grip on the same machine is no way out when it is taken: one of those at most, unless nothing else is left.
  const sameStation = ranked.filter((e) => e.equipment === target.equipment && patternOf(e) === pattern).slice(1);
  const last = new Set(sameStation);
  return [...ranked.filter((e) => !last.has(e)), ...sameStation].slice(0, limit);
}
