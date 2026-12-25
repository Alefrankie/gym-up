import { userSchema } from '@gym-up/contracts';
import { api } from '#lib/api/client';
import { session } from '#lib/session';
import { t, tn } from '#lib/i18n';
import { isTimed, plannedSeconds } from '#lib/timed';

interface Planned {
  targetSets: number;
  targetReps?: number;
  restSeconds?: number | null;
  type?: string;
  sets?: { reps: number; seconds?: number }[] | null;
}

/** Seconds of work: ~45 a set, or the time it asks for on an exercise done by time. */
const workSeconds = (e: Planned): number =>
  !isTimed(e.type)
    ? e.targetSets * 45
    : Array.from({ length: e.targetSets }, (_, i) => plannedSeconds(e.type, e.sets?.[i], e.targetReps)).reduce((n, s) => n + s, 0);

/** Planned sets of a list of routine exercises. */
export const totalSets = (exercises: readonly { targetSets: number }[]) => exercises.reduce((n, e) => n + e.targetSets, 0);

/**
 * Rough duration: the work of each set plus its rest (90 s when the routine does not say),
 * rounded to 5 minutes. Good enough to plan the session, not a promise.
 */
export const estimateMinutes = (exercises: readonly Planned[]) =>
  Math.max(5, Math.round(exercises.reduce((n, e) => n + e.targetSets * (e.restSeconds ?? 90) + workSeconds(e), 0) / 300) * 5);

/** "≈ 45 min · 5 ejercicios · 20 series" */
export const sessionSummary = (exercises: readonly Planned[]) =>
  t('workout.summary', {
    min: estimateMinutes(exercises),
    exercises: tn('workout.exerciseCount', exercises.length),
    sets: tn('sets.count', totalSets(exercises)),
  });

const BODY_KEY = 'body-weight-kg';

/** The body weight this person gave: the profile's (same on every device), else this device's last value; null if never. */
export function knownBodyWeightKg(): number | null {
  const fromProfile = session.user?.bodyWeightKg;
  if (fromProfile) return fromProfile;
  try {
    return Number(localStorage.getItem(BODY_KEY)) || null;
  } catch {
    return null;
  }
}

/** Body weight for calorie estimates: 75 kg when nobody gave one. Never save it: it is a guess, not a measure. */
export const bodyWeightKg = (): number => knownBodyWeightKg() ?? 75;

/** Keeps a new body weight on the profile; offline it stays on this device until the next save works. */
export async function saveBodyWeightKg(kg: number) {
  try {
    localStorage.setItem(BODY_KEY, String(kg));
  } catch {
    /* private mode */
  }
  if (session.user?.bodyWeightKg === kg) return;
  try {
    await session.set(await api('/auth/me', { method: 'PATCH', body: { bodyWeightKg: kg }, schema: userSchema }));
  } catch {
    /* offline: the local value is used meanwhile */
  }
}

/** Weight training burns about 5 MET: kcal = MET × body kg × hours. An estimate, shown as one. */
export const estimateKcal = (seconds: number, kg = bodyWeightKg()) => Math.round(5 * kg * (seconds / 3600));

/** "0:50:15": hours, minutes and seconds, like a stopwatch. */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Hours and minutes for two boxes, rounded together: 59 min 40 s is 1 h 0 min, never "60 min". */
export function hoursMinutes(seconds: number): [number, number] {
  const total = Math.round(seconds / 60);
  return [Math.floor(total / 60), total % 60];
}

/** "3'30\"" */
export function formatRest(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}'${String(s % 60).padStart(2, '0')}"`;
}

/**
 * Average and median rest between ticked sets, from when each was ticked. Gaps over 15 min are a pause,
 * not rest, and are left out. Null when there are not enough timestamps (e.g. a workout from another device).
 */
export function restStats(doneAt: (number | undefined)[]): { avg: number; median: number } | null {
  const times = doneAt.filter((x): x is number => !!x).sort((a, b) => a - b);
  const gaps = times
    .slice(1)
    .map((x, i) => (x - times[i]!) / 1000)
    .filter((g) => g > 5 && g < 900)
    .sort((a, b) => a - b);
  if (gaps.length < 2) return null;
  const mid = Math.floor(gaps.length / 2);
  return {
    avg: gaps.reduce((n, g) => n + g, 0) / gaps.length,
    median: gaps.length % 2 ? gaps[mid]! : (gaps[mid - 1]! + gaps[mid]!) / 2,
  };
}
