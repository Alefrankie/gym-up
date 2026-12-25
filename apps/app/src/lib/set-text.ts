import { dateLocale, tn } from '#lib/i18n';
import { volumeText, weightText, weightUnit } from '#lib/weight';

export const repsLabel = (reps: number): string => `${reps} ${tn('progress.repsUnit', reps)}`;

/** A set as it is read: "57,5 kg × 10", or only its reps when it was done without weight. `weight` is already in `unit`. */
export const setText = (weight: number, unit: string, reps: number): string => (weight > 0 ? `${weightText(weight)} ${unit} × ${reps}` : repsLabel(reps));

/** What a set was done with: "75 + 10" for body weight plus added weight, '' when neither is known. */
export const loadText = (weight: number, body: number | null | undefined, plus = ' + '): string =>
  [body || null, weight || null].filter((x): x is number => x !== null).map(weightText).join(plus);

/** What a past session adds up to: its kilos, its reps when nothing was lifted, null when the server sent neither. */
export function sessionTotal(item: { totalVolume: number; totalReps?: number }): { value: string; unit: string } | null {
  if (item.totalVolume > 0) return { value: volumeText(item.totalVolume), unit: weightUnit() };
  if (item.totalReps) return { value: item.totalReps.toLocaleString(dateLocale()), unit: tn('progress.repsUnit', item.totalReps) };
  return null;
}
