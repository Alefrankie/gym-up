import { localDay } from '#lib/dates';
import { MAX_MEANINGFUL_DURATION_S } from '#lib/history-month';
import { REST_SECONDS, restTimer } from './rest.svelte';
import { setClock } from './set-clock.svelte';
import { sync } from './sync.svelte';
import { saveSnapshot, setActiveWorkoutId, type WorkoutSnapshot } from './workout-session';

/** Sets ticked in a workout: what would be lost by throwing it away. */
export const setsDone = (snap: WorkoutSnapshot): number => Object.values(snap.rows).filter((r) => r.completed).length;

/**
 * The day of a workout nobody is doing now: logged for another day, or left open for hours. Null while it is live.
 */
export const leftOn = (snap: WorkoutSnapshot, now = Date.now()): string | null =>
  snap.day ?? (now - snap.startedAt > MAX_MEANINGFUL_DURATION_S * 1000 ? localDay(new Date(snap.startedAt)) : null);

/**
 * How long the session took, by the clock, and what we would suggest instead when the clock can't be
 * trusted: a past day (no clock at all), or a timer left running long after the last set.
 */
export function sessionDuration(snap: WorkoutSnapshot): { clockSeconds: number | null; suggestedSeconds: number; doubtful: boolean } {
  const rest = new Map(snap.exercises.map((e) => [e.exerciseId, e.restSeconds ?? REST_SECONDS]));
  const done = Object.entries(snap.rows).filter(([, r]) => r.completed);
  // The work of each set done (its own time when it has one) plus its rest, and five minutes to get going.
  const work = done.reduce((n, [key, r]) => n + (r.seconds ?? 45) + (rest.get(key.slice(0, key.lastIndexOf(':'))) ?? REST_SECONDS), 300);
  const estimate = Math.max(10, Math.min(360, Math.round(work / 300) * 5)) * 60;
  const before = snap.endedAt ? Math.round((snap.endedAt - snap.startedAt) / 1000) : 0;
  if (snap.editing && before > 0) return { clockSeconds: null, suggestedSeconds: before, doubtful: false };
  if (snap.day) return { clockSeconds: null, suggestedSeconds: estimate, doubtful: true };
  const clock = Math.max(60, Math.round((Date.now() - snap.startedAt) / 1000));
  const lastDone = Math.max(0, ...done.map(([, r]) => r.doneAt ?? 0));
  // Done the last set and walked away: the session ended a few minutes after it, not now.
  const byLastSet = lastDone > snap.startedAt ? Math.round((lastDone - snap.startedAt) / 1000) + 300 : estimate;
  const doubtful = clock > 3 * 3600 || (lastDone > 0 && Date.now() - lastDone > 30 * 60 * 1000);
  return { clockSeconds: clock, suggestedSeconds: doubtful ? Math.min(byLastSet, clock) : clock, doubtful };
}

/** Marks the workout finished here and queues it for the server. Works with no signal. */
export async function closeWorkout(snap: WorkoutSnapshot, durationSeconds?: number): Promise<void> {
  snap.status = 'completed';
  snap.editing = false;
  if (durationSeconds) {
    // Longer than the clock: the session began before the app was opened. It ends now, never in the future.
    snap.endedAt = Math.min(snap.startedAt + durationSeconds * 1000, Date.now());
    snap.startedAt = snap.endedAt - durationSeconds * 1000;
  } else snap.endedAt ??= Date.now();
  await saveSnapshot(snap);
  await sync.enqueue({ type: 'finish-workout', workoutId: snap.workoutId, durationSeconds });
  await setActiveWorkoutId(null);
  restTimer.skip();
  setClock.cancel();
}
