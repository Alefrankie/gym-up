import { dateLocale, t, tn } from '#lib/i18n';
import { distanceText } from '#lib/distance';
import { clock, isTimed, plannedSeconds } from '#lib/timed';
import { volumeText, weightText, weightUnit, type WeightUnit } from '#lib/weight';

export const repsLabel = (reps: number): string => `${reps} ${tn('progress.repsUnit', reps)}`;

/** What a set done by time was: "30:00", or "30:00 · 5,2 km" when it noted how far. */
export const timeText = (seconds: number, unit: WeightUnit, distanceM?: number | null): string =>
  distanceM ? `${clock(seconds)} · ${distanceText(distanceM, unit)}` : clock(seconds);

/** A set as it is read: "57,5 kg × 10", its reps alone without weight, or its time ("1:30"). `weight` is already in `unit`. */
export const setText = (weight: number, unit: WeightUnit, reps: number, seconds?: number | null, distanceM?: number | null): string =>
  weight > 0 ? `${weightText(weight)} ${unit} × ${seconds == null ? reps : clock(seconds)}` : seconds == null ? repsLabel(reps) : timeText(seconds, unit, distanceM);

/** What a planned set asks for: "10 reps", or "0:45" on an exercise done by time. */
export function targetText(ex: { type?: string; targetReps: number; sets?: { reps: number; type: string; seconds?: number }[] | null }): string {
  if (!isTimed(ex.type)) return t('sets.repsTarget', { reps: ex.targetReps });
  return clock(plannedSeconds(ex.type, ex.sets?.find((s) => s.type === 'normal') ?? ex.sets?.[0], ex.targetReps));
}

/** What a set was done with: "75 + 10" for body weight plus added weight, '' when neither is known. */
export const loadText = (weight: number, body: number | null | undefined, plus = ' + '): string =>
  [body || null, weight || null].filter((x): x is number => x !== null).map(weightText).join(plus);

/** What a past session adds up to: its kilos, its reps when nothing was lifted, null when the server sent neither. */
export function sessionTotal(item: { totalVolume: number; totalReps?: number }): { value: string; unit: string } | null {
  if (item.totalVolume > 0) return { value: volumeText(item.totalVolume), unit: weightUnit() };
  if (item.totalReps) return { value: item.totalReps.toLocaleString(dateLocale()), unit: tn('progress.repsUnit', item.totalReps) };
  return null;
}
