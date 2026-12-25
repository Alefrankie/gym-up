import type { WeightUnit } from '#lib/weight';

/** The usual climb to the working weight: lighter and longer first, close to it and short last. */
const CLIMB = [
  { part: 0.5, reps: 10 },
  { part: 0.7, reps: 6 },
  { part: 0.85, reps: 3 },
] as const;

/** Smallest step that can be loaded on both sides of a bar, and found on racks and stacks. */
const STEP: Record<WeightUnit, number> = { kg: 2.5, lbs: 5 };

/**
 * What to put on the warm-up set number `index` (from 0) before working with `working`, both in the person's unit.
 * Rounded down to a weight that exists, never under the `bar` (0 without one) nor over the working weight.
 */
export function warmupSet(working: number, index: number, unit: WeightUnit, bar = 0): { weight: number; reps: number } {
  const { part, reps } = CLIMB[Math.min(index, CLIMB.length - 1)]!;
  const weight = Math.floor((working * part) / STEP[unit] + 1e-9) * STEP[unit];
  return { weight: Math.min(working, Math.max(bar, weight)), reps };
}
