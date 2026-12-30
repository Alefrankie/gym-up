import { localDay } from '#lib/dates';
import { dayLabel } from '#lib/plan-names';
import { FREE_SESSION_DAY_ID, todayWorkoutResponseSchema, type TodayWorkoutResponse, type WeightUnit } from '@gym-up/contracts';
import { cachedGet, invalidateCache, updateCached } from './cache';
import { closeWorkout, leftOn, sessionDuration, setsDone } from './close-workout';
import { restTimer } from './rest.svelte';
import { setClock } from './set-clock.svelte';
import { sync } from './sync.svelte';
import { deleteSnapshot, getActiveWorkoutId, loadSnapshot, saveSnapshot, setActiveWorkoutId, type WorkoutSnapshot } from './workout-session';

type WorkoutDay = Extract<TodayWorkoutResponse, { kind: 'workout_day' }>;

/**
 * Starts locally first: the workout exists on this device immediately (id generated here, exercises from the
 * routine as the server last described it) and the `start-workout` command reaches the server whenever there is signal.
 * Returns the id of the workout to open.
 */
export async function beginWorkout(t: WorkoutDay, day?: string): Promise<string> {
  const active = await getActiveWorkoutId();
  // The routine's existing workout is today's; logging an earlier day or reusing a discarded id is always a new one.
  const existing = day || (t.existingWorkoutId && isDiscarded(t.existingWorkoutId)) ? null : t.existingWorkoutId;
  const id = existing ?? active ?? crypto.randomUUID();
  if (!existing && !active) {
    await saveSnapshot({
      workoutId: id,
      routineDayId: t.routineDay.id,
      dayName: t.routineDay.dayName,
      exercises: t.exercises,
      rows: {},
      status: 'in_progress',
      unit: t.weightUnit,
      startedAt: Date.now(),
      ...(day ? { day } : {}),
    });
    await sync.enqueue({ type: 'start-workout', id, routineDayId: t.routineDay.id, ...(day ? { date: day } : { startedOn: localDay() }) });
  }
  await setActiveWorkoutId(id);
  return id;
}

/** Throws away a workout in progress, here and (once there is signal) on the server. */
/**
 * Workouts cancelled on this device. Until the server processes the discard, its lists still report them
 * in progress; screens filter these out so a cancelled workout never comes back as "continue".
 */
const DISCARDED_KEY = 'gymup.discardedWorkouts';
const discarded = new Set<string>(readDiscarded());
function readDiscarded(): string[] {
  try {
    return JSON.parse(localStorage.getItem(DISCARDED_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}
export const isDiscarded = (id: string) => discarded.has(id);

export async function cancelWorkoutById(id: string): Promise<void> {
  const snap = await loadSnapshot(id);
  discarded.add(id);
  try {
    localStorage.setItem(DISCARDED_KEY, JSON.stringify([...discarded].slice(-20)));
  } catch {}
  await sync.cancelWorkout(id);
  await deleteSnapshot(id);
  if ((await getActiveWorkoutId()) === id) await setActiveWorkoutId(null);
  restTimer.skip();
  setClock.cancel();
  // The cached copies of today's routine (and its weekday routine) may still say "in progress": fix them so Inicio offers to start again.
  const reset = (d: TodayWorkoutResponse): TodayWorkoutResponse =>
    d.kind === 'workout_day' && d.existingWorkoutId === id ? { ...d, workoutStatus: 'not_started', existingWorkoutId: null } : d;
  await updateCached<TodayWorkoutResponse>('/workouts/today', reset);
  if (snap?.routineDayId) {
    await updateCached<TodayWorkoutResponse>(`/workouts/routine/${snap.routineDayId}`, reset);
  }
}

export type StartOutcome = { kind: 'started'; workoutId: string } | { kind: 'declined' } | { kind: 'missing' };

/**
 * Starts any routine of a program, on any day. If another workout is in progress the caller decides whether this one
 * takes its place (`confirmReplace`): with sets done it is finished and saved, empty it is dropped. If this very
 * routine is already in progress it is simply continued.
 */
/** `day` (YYYY-MM-DD) logs the routine as done on an earlier day instead of today. */
export async function startRoutine(
  routineDayId: string,
  confirmReplace: (inProgressName: string, setsDone: number) => boolean | Promise<boolean>,
  day?: string,
): Promise<StartOutcome> {
  const active = await getActiveWorkoutId();
  let leaving: WorkoutSnapshot | null = null;
  if (active) {
    const snap = await loadSnapshot(active);
    if (snap && snap.status === 'in_progress') {
      // Left open on an earlier day, the same routine today is another workout.
      const same = snap.routineDayId === routineDayId && snap.day === day && (!!day || (leftOn(snap) ?? localDay()) === localDay());
      if (same) {
        return { kind: 'started', workoutId: active };
      }
      if (!(await confirmReplace(dayLabel(snap.dayName), setsDone(snap)))) return { kind: 'declined' };
      leaving = snap;
    }
  }
  const routine = (await cachedGet(`/workouts/routine/${routineDayId}`, todayWorkoutResponseSchema)).data;
  if (routine.kind !== 'workout_day') return { kind: 'missing' };
  // Only once the new one can start: with no signal, the one under way stays as it was.
  if (leaving && setsDone(leaving)) {
    const d = sessionDuration(leaving);
    await closeWorkout(leaving, d.doubtful ? d.suggestedSeconds : undefined);
  } else if (leaving) await cancelWorkoutById(leaving.workoutId);
  const workoutId = await beginWorkout(routine, day);
  await invalidateCache(['/workouts/today']);
  return { kind: 'started', workoutId };
}

/**
 * Starts an ad-hoc free workout with no predefined routine. Works completely offline from the first tap:
 * the local snapshot starts with no exercises and syncs against the hidden system free-session day.
 */
export async function startFreeSession(
  confirmReplace: (inProgressName: string, setsDone: number) => boolean | Promise<boolean>,
  unit: WeightUnit = 'kg',
): Promise<StartOutcome> {
  const active = await getActiveWorkoutId();
  let leaving: WorkoutSnapshot | null = null;
  if (active) {
    const snap = await loadSnapshot(active);
    if (snap && snap.status === 'in_progress') {
      const same = snap.routineDayId === FREE_SESSION_DAY_ID && !snap.day && (leftOn(snap) ?? localDay()) === localDay();
      if (same) return { kind: 'started', workoutId: active };
      if (!(await confirmReplace(dayLabel(snap.dayName), setsDone(snap)))) return { kind: 'declined' };
      leaving = snap;
    }
  }
  if (leaving && setsDone(leaving)) {
    const d = sessionDuration(leaving);
    await closeWorkout(leaving, d.doubtful ? d.suggestedSeconds : undefined);
  } else if (leaving) await cancelWorkoutById(leaving.workoutId);
  const id = crypto.randomUUID();
  await saveSnapshot({
    workoutId: id,
    routineDayId: FREE_SESSION_DAY_ID,
    dayName: 'Sesión libre',
    exercises: [],
    rows: {},
    status: 'in_progress',
    unit,
    startedAt: Date.now(),
  });
  await sync.enqueue({ type: 'start-workout', id, routineDayId: FREE_SESSION_DAY_ID, startedOn: localDay() });
  await setActiveWorkoutId(id);
  await invalidateCache(['/workouts/today']);
  return { kind: 'started', workoutId: id };
}
