import { dateLocale, t, tn } from '#lib/i18n';
import { clock, isTimed, plannedSeconds } from '#lib/timed';
import { volumeText, weightText, weightUnit } from '#lib/weight';

export const repsLabel = (reps: number): string => `${reps} ${tn('progress.repsUnit', reps)}`;

/** A set as it is read: "57,5 kg × 10", its reps alone without weight, or its time ("1:30"). `weight` is already in `unit`. */
export const setText = (weight: number, unit: string, reps: number, seconds?: number | null): string =>
  weight > 0 ? `${weightText(weight)} ${unit} × ${seconds == null ? reps : clock(seconds)}` : seconds == null ? repsLabel(reps) : clock(seconds);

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
