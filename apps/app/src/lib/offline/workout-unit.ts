import { readable, toDisplay, toKg, type WeightUnit } from '#lib/weight';
import type { WorkoutSnapshot } from './workout-session';

/**
 * A workout kept in one unit when the person now reads in the other, as after changing it in Settings mid-session.
 * A set done keeps its exact weight; one still to do is only a proposal, so it lands on a weight that reads well.
 */
export function useUnit(snap: WorkoutSnapshot, unit: WeightUnit): boolean {
  if (snap.unit === unit) return false;
  const from = snap.unit;
  const convert = (weight: number, done: boolean) => {
    const kg = toKg(weight, from);
    return unit === 'lbs' ? toDisplay(kg, unit) : done ? kg : readable(kg, unit);
  };
  for (const r of Object.values(snap.rows)) {
    // Followed the working weight while it was the one suggested: it still is.
    if (r.suggested !== undefined) r.suggested = convert(r.suggested, r.completed);
    r.weight = convert(r.weight, r.completed);
    for (const d of r.drops ?? []) d.weight = convert(d.weight, d.completed);
  }
  snap.unit = unit;
  return true;
}
