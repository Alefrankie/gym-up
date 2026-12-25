/** What ranks a set: its weight in kg, then its reps, or its time when the exercise is done by time (DR-0016). */
export interface SetMark {
  weight: number;
  reps: number;
  durationSeconds?: number | null;
}

/** Above 0 when `a` is the better set. A timed set always beats one of the same exercise noted in reps before times existed. */
export function compareSets(a: SetMark, b: SetMark): number {
  const timed = Number(a.durationSeconds != null) - Number(b.durationSeconds != null);
  return timed || a.weight - b.weight || (a.durationSeconds ?? a.reps) - (b.durationSeconds ?? b.reps);
}
