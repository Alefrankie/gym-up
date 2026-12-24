import type { WeightUnit } from '#lib/weight';

/** Plates found in practically every gym, heaviest first. A 25 kg plate is not: 20 kg ones always can stand in for it. */
const PLATES: Record<WeightUnit, readonly number[]> = { kg: [20, 15, 10, 5, 2.5, 1.25], lbs: [45, 35, 25, 10, 5, 2.5] };

/** Bars to pick from, the usual one first: Olympic, women's, EZ or short, light. */
export const BARS: Record<WeightUnit, readonly number[]> = { kg: [20, 15, 10, 8], lbs: [45, 35, 25, 15] };

export type Loading = {
  /** Plates on each side, from the inside out; empty for the bar alone. */
  side: number[];
  /** What the plates cannot reach, over the whole bar. */
  short: number;
};

/** The plates that load a bar up to a total weight, or null when the bar alone already weighs more. */
export function loadBar(total: number, bar: number, unit: WeightUnit): Loading | null {
  // In hundredths, so 1.25 kg plates add up exactly.
  let left = Math.round((total - bar) * 100);
  if (left < 0) return null;
  const side: number[] = [];
  for (const plate of PLATES[unit]) {
    const pair = plate * 200;
    for (; left >= pair; left -= pair) side.push(plate);
  }
  return { side, short: left / 100 };
}

/** "20 + 20 + 5" is easier to read as "2 × 20 + 5". */
export function sideText(side: readonly number[], format: (value: number) => string): string {
  const groups: { plate: number; n: number }[] = [];
  for (const plate of side) {
    const last = groups.at(-1);
    if (last?.plate === plate) last.n++;
    else groups.push({ plate, n: 1 });
  }
  return groups.map((g) => (g.n > 1 ? `${g.n} × ${format(g.plate)}` : format(g.plate))).join(' + ');
}

const BAR_KEY = 'gymup.bars';

const saved = (): Record<string, number> => {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(BAR_KEY) ?? '{}');
    return all && typeof all === 'object' ? (all as Record<string, number>) : {};
  } catch {
    return {};
  }
};

/** The bar last picked for an exercise on this device; the usual one until then. */
export function barFor(exerciseId: string, unit: WeightUnit): number {
  const bar = saved()[`${exerciseId}:${unit}`];
  return bar !== undefined && BARS[unit].includes(bar) ? bar : BARS[unit][0]!;
}

export function saveBar(exerciseId: string, unit: WeightUnit, bar: number): void {
  try {
    localStorage.setItem(BAR_KEY, JSON.stringify({ ...saved(), [`${exerciseId}:${unit}`]: bar }));
  } catch {
    /* private mode: the choice lasts while the screen is open */
  }
}
