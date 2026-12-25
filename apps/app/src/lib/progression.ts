import type { WeightUnit } from '#lib/weight';

/**
 * Double progression (DR-0021 §3, its "increase" row): every working set reached its reps last time, so the next
 * weight that exists is due. It is only offered, never applied on its own.
 */

const LOWER_BODY = new Set(['quadriceps', 'hamstrings', 'glutes', 'adductors', 'abductors', 'calves']);

/** How much to add, and the grid of weights that exist on that equipment, both in the unit shown (DR-0021 §4). */
function step(weight: number, unit: WeightUnit, equipment: string | null | undefined, muscle: string): { add: number; grid: number } {
  const lbs = unit === 'lbs';
  const lower = LOWER_BODY.has(muscle);
  switch (equipment) {
    case 'barbell':
      return lbs ? { add: lower ? 10 : 5, grid: 5 } : { add: lower ? 5 : 2.5, grid: 2.5 };
    case 'machine':
    case 'cable': {
      const add = lbs ? (lower ? 10 : 5) : lower ? 5 : 2.5;
      return { add, grid: lbs ? 5 : 2.5 };
    }
    case 'dumbbell': {
      const add = lbs ? 5 : !lower && weight < 10 ? 1 : 2;
      return { add, grid: add };
    }
    case 'kettlebell':
      return lbs ? { add: 9, grid: 1 } : { add: 4, grid: 4 };
    default:
      return lbs ? { add: 5, grid: 5 } : { add: 2.5, grid: 2.5 };
  }
}

/** The next weight up from this one, rounded down to one that exists: always more, never more than one step. */
export function nextWeight(weight: number, unit: WeightUnit, equipment: string | null | undefined, muscle: string): number {
  const { add, grid } = step(weight, unit, equipment, muscle);
  return Math.floor((weight + add) / grid + 1e-6) * grid;
}

/** The weight a session was about: its most repeated one, the heavier between equals; 0 without sets. */
export function mainWeight(sets: readonly { weight: number }[]): number {
  const times = new Map<number, number>();
  for (const s of sets) times.set(s.weight, (times.get(s.weight) ?? 0) + 1);
  return [...times].reduce((a, b) => (b[1] > a[1] || (b[1] === a[1] && b[0] > a[0]) ? b : a), [0, 0])[0]!;
}

/**
 * The main weight of the last session when its every set reached its reps, or null when it is not time to go up.
 * A session cut short proves nothing.
 *
 * @param sets    working sets of the last session, in order
 * @param targets reps each of today's working sets asks for, in order
 */
export function masteredWeight(sets: readonly { weight: number; reps: number }[], targets: readonly number[]): number | null {
  if (!targets.length || sets.length < targets.length) return null;
  const weight = mainWeight(sets);
  const reached = sets.every((s, i) => s.weight !== weight || s.reps >= (targets[i] ?? targets.at(-1)!));
  return weight > 0 && reached ? weight : null;
}
