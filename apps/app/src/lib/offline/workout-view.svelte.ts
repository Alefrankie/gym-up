import { daysSince, localDay, loggedForDay } from '#lib/dates';
import { mergeRepeated } from '#lib/merge-repeated';
import { goto } from '$app/navigation';
import { lastPerformanceSchema, todayWorkoutResponseSchema, workoutDetailSchema, type RoutineExerciseDto, type SetType, type WorkoutDetailDto } from '@gym-up/contracts';
import { z } from 'zod';
import { api, ApiRequestError } from '#lib/api/client';
import { cachedGet } from './cache';
import { REST_SECONDS, restTimer, WARMUP_REST_SECONDS } from './rest.svelte';
import { setClock } from './set-clock.svelte';
import { coachSay } from '#lib/coach/coach.svelte';
import { reactToSet } from '#lib/coach/triggers';
import { cancelWorkoutById } from './start-workout';
import { sync } from './sync.svelte';
import { loadSnapshot, rowKey, saveSnapshot, setActiveWorkoutId, type DropRow, type SetRow, type WorkoutSnapshot } from './workout-session';
import { session } from '#lib/session';
import { t } from '#lib/i18n';
import { isTimed, plannedSeconds } from '#lib/timed';
import { bodyToDisplay, maxWeight, toDisplay, weightText, type WeightUnit } from '#lib/weight';
import { barFor } from '#lib/plates';
import { warmupSet } from '#lib/warmup';
import { mainWeight, masteredWeight, nextWeight } from '#lib/progression';

const exerciseHistorySchema = z.object({ last: lastPerformanceSchema });

/** Title of a workout whose routine name is not known. */
const UNNAMED = 'Entrenamiento';
/** After a break this long the old weight is enough to start with. */
const STEP_UP_DAYS = 28;
const MAX_HOLD_SECONDS = 120;
const MAX_REPS = 30;

/** A server set's right side, kept locally only when it differs from the left (DR-0040). */
const splitRight = (e: { reps: number; repsRight?: number | null }): number | null =>
  e.repsRight != null && e.repsRight !== e.reps ? e.repsRight : null;

/** An exercise known only by the sets the server has of it: they are its plan. No planned sets when the rest has no plan either. */
const outsidePlan = (e: WorkoutDetailDto['entries'][number], exerciseOrder: number, all: WorkoutDetailDto['entries'] | null): RoutineExerciseDto => ({
  id: e.exerciseId,
  exerciseId: e.exerciseId,
  exerciseName: e.exerciseName,
  muscleGroup: e.muscleGroup,
  type: e.exerciseType,
  isUnilateral: e.isUnilateral,
  targetSets: all?.reduce((n, x) => (x.exerciseId === e.exerciseId ? Math.max(n, x.setNumber) : n), 0) ?? 0,
  targetReps: e.reps || 10,
  exerciseOrder,
});

/** Drops a drop set may have after its first weight; the API accepts the same (DR-0033). */
export const MAX_DROPS = 5;

/** Weight of the next drop: 25 % lighter, rounded to the plates a gym has (2.5 kg / 5 lbs). */
export function dropWeight(weight: number, u: 'kg' | 'lbs'): number {
  const step = u === 'lbs' ? 5 : 2.5;
  return Math.max(0, Math.round((weight * 0.75) / step) * step);
}

/** A library exercise put into a session: how it is measured decides what its sets ask for. */
interface SessionExercise {
  id: string;
  name: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment?: string;
  exerciseType?: string;
  isUnilateral?: boolean;
}

let justFinished: string | null = null;

/** True once, right after this workout was finished here: its summary celebrates then and never when opened later. */
export function takeJustFinished(id: string): boolean {
  if (justFinished !== id) return false;
  justFinished = null;
  return true;
}

/**
 * State and actions of one workout, shared by the routine overview and the single-exercise screen. Both read the
 * local snapshot first (works with no signal) and every change is written locally, then queued for the server.
 */
export class WorkoutView {
  snap = $state<WorkoutSnapshot | null>(null);
  error = $state<string | null>(null);
  finishing = $state(false);
  /** The server no longer has this workout: it was deleted on another device. */
  gone = $state(false);
  cancelling = $state(false);
  now = $state(Date.now());

  #id: string;
  // Exercises the Coach already teased for lowering the weight in this workout (once each).
  #dropped = new Set<string>();
  #historyRequested = new Set<string>();
  #tick: ReturnType<typeof setInterval> | undefined;
  #unsubscribe: (() => void) | undefined;

  constructor(id: string) {
    this.#id = id;
  }

  get unit(): 'kg' | 'lbs' {
    return this.snap?.unit ?? 'kg';
  }

  /** Exercises measured in reps of your own body: the ones where `weight` means added weight. */
  isBodyweight(ex: Pick<RoutineExerciseDto, 'type'>): boolean {
    return ex.type === 'bodyweight_reps';
  }

  /** Exercises measured by time instead of reps (DR-0016). */
  isTimed(ex: Pick<RoutineExerciseDto, 'type'>): boolean {
    return isTimed(ex.type);
  }

  /** Exercises worked one side at a time: their sets carry reps per side (DR-0040). */
  isUnilateral(exerciseId: string): boolean {
    return this.snap?.exercises.find((e) => e.exerciseId === exerciseId)?.isUnilateral === true;
  }

  /** Right-side reps to send: both sides for a unilateral set (equal unless split), nothing otherwise. */
  #repsRight(exerciseId: string, r: { reps: number; repsRight?: number | null }): number | undefined {
    return this.isUnilateral(exerciseId) ? (r.repsRight ?? r.reps) : undefined;
  }

  /** Sets one side's reps of a unilateral set; the row stays "equal" while both sides match. */
  async setSideReps(exerciseId: string, n: number, side: 'left' | 'right', value: number) {
    const r = this.row(exerciseId, n);
    if (!r) return;
    const right = r.repsRight ?? r.reps;
    if (side === 'left') r.reps = value;
    const nextRight = side === 'right' ? value : right;
    r.repsRight = nextRight === r.reps ? null : nextRight;
    await this.edited(exerciseId, n);
  }

  /**
   * Body weight to show next to the added weight, in the display unit: what the set captured when it
   * was logged, else what the profile says now. Null when the profile has none — the 75 kg that
   * `workout-math.ts` assumes for calories is a calorie estimate, not a weight anyone lifted.
   */
  bodyWeight(ex: RoutineExerciseDto, n?: number): number | null {
    if (!this.isBodyweight(ex)) return null;
    const captured = n !== undefined ? this.row(ex.exerciseId, n)?.bodyWeightKg : null;
    const kg = captured ?? session.user?.bodyWeightKg ?? null;
    return kg ? bodyToDisplay(kg, this.unit) : null;
  }

  /**
   * Captures the profile's body weight on a bodyweight set the first time it is sent. Only the first
   * capture counts: editing the set later, or replaying it after the profile changed, keeps it.
   * `undefined` means never captured; `null` means captured while the profile had no body weight,
   * and that is an answer, not a gap — a profile filled in afterwards must not rewrite it.
   */
  #capture(exerciseId: string, r: SetRow) {
    if (r.bodyWeightKg !== undefined) return;
    const ex = this.snap?.exercises.find((e) => e.exerciseId === exerciseId);
    if (!ex || !this.isBodyweight(ex)) return;
    r.bodyWeightKg = session.user?.bodyWeightKg ?? null;
  }
  get isCompleted(): boolean {
    return this.snap?.status === 'completed';
  }

  /** Being trained now; not a day written down later nor a finished session under correction: no clock, rest or Coach there. */
  get live(): boolean {
    return !!this.snap && !this.isCompleted && !this.snap.day && !this.snap.editing;
  }

  /** Time since the workout started; anything past 6 h is a forgotten session, not a clock. */
  get elapsed(): string | null {
    if (!this.snap || !this.live) return null;
    const secs = Math.floor((this.now - this.snap.startedAt) / 1000);
    if (secs < 0 || secs > 6 * 3600) return null;
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
  }

  /** Sets shown for an exercise: the target, or more if the workout already has more. */
  setNumbers(ex: RoutineExerciseDto): number[] {
    const used = Object.keys(this.snap?.rows ?? {})
      .filter((k) => k.startsWith(`${ex.exerciseId}:`))
      .map((k) => Number(k.split(':')[1]));
    return Array.from({ length: Math.max(ex.targetSets, ...used, 0) }, (_, i) => i + 1);
  }

  /** Working sets are numbered from 1; warm-ups keep their letter and do not advance the count. */
  displaySetNumber(ex: RoutineExerciseDto, n: number): number {
    return this.setNumbers(ex)
      .filter((k) => k < n && this.row(ex.exerciseId, k)?.type !== 'warmup').length + 1;
  }

  row(exerciseId: string, n: number) {
    return this.snap?.rows[rowKey(exerciseId, n)];
  }

  /**
   * Volume of the completed working sets, in the display unit: reps × weight, both sides of a unilateral
   * set (DR-0040). Warm-ups do not count; drops count with their own reps and weight.
   */
  get volume(): number {
    return Math.round(this.#addUp((reps, weight) => reps * weight));
  }

  /** Reps of the same sets: what the session adds up to when nothing was lifted. */
  get totalReps(): number {
    return this.#addUp((reps) => reps);
  }

  /** Seconds of the sets done by time: what a session of only those adds up to. */
  get totalSeconds(): number {
    return Object.values(this.snap?.rows ?? {}).reduce((n, r) => (r.completed && r.type !== 'warmup' ? n + (r.seconds ?? 0) : n), 0);
  }

  /** Metres of the cardio sets that noted their distance. */
  get totalDistanceM(): number {
    return Object.values(this.snap?.rows ?? {}).reduce((n, r) => (r.completed && r.type !== 'warmup' ? n + (r.distanceM ?? 0) : n), 0);
  }

  #addUp(of: (reps: number, weight: number) => number): number {
    const snap = this.snap;
    if (!snap) return 0;
    let total = 0;
    for (const [key, r] of Object.entries(snap.rows)) {
      // A set done by time has no reps to add up.
      if (!r.completed || r.type === 'warmup' || r.seconds !== undefined) continue;
      const exerciseId = key.slice(0, key.lastIndexOf(':'));
      const right = this.isUnilateral(exerciseId) ? (r.repsRight ?? r.reps) : 0;
      total += of(r.reps + right, r.weight);
      for (const d of r.drops ?? []) if (d.completed) total += of(d.reps, d.weight);
    }
    return total;
  }

  /** Completed / total sets of one exercise. */
  progress(ex: RoutineExerciseDto): { done: number; total: number } {
    const nums = this.setNumbers(ex);
    return { done: nums.filter((n) => this.row(ex.exerciseId, n)?.completed).length, total: nums.length };
  }

  /** Completed sets of one exercise, in order, for summaries (history, finished workout). */
  doneSets(ex: RoutineExerciseDto): { n: number; seconds?: number; distanceM?: number; reps: number; repsRight: number | null; weight: number; body: number | null; type: SetType; drops: { reps: number; weight: number }[]; record?: boolean }[] {
    const uni = this.isUnilateral(ex.exerciseId);
    const sets = this.setNumbers(ex)
      .map((n) => ({ n, r: this.row(ex.exerciseId, n) }))
      .filter((x) => x.r?.completed)
      // Only what the set itself captured, and only where body mass is part of the lift: a summary
      // must not read today's profile into a past set, nor show a body weight a bad write left on a
      // barbell or machine set.
      .map(({ n, r }) => ({
        n,
        ...(r!.seconds === undefined ? {} : { seconds: r!.seconds }),
        ...(r!.distanceM === undefined ? {} : { distanceM: r!.distanceM }),
        reps: r!.reps,
        // Both sides of a unilateral set (equal unless split); null on bilateral exercises.
        repsRight: uni ? (r!.repsRight ?? r!.reps) : null,
        weight: r!.weight,
        body: this.isBodyweight(ex) && r!.bodyWeightKg ? bodyToDisplay(r!.bodyWeightKg, this.unit) : null,
        type: r!.type ?? ('normal' as SetType),
        drops: (r!.drops ?? []).filter((d) => d.completed).map((d) => ({ reps: d.reps, weight: d.weight })),
        record: false,
      }));
    const best = this.#recordSet(ex, sets);
    if (best) best.record = true;
    return sets;
  }

  /**
   * The set that beat the all-time best known when the session started (heavier, or as heavy with more reps);
   * when several did, the best of them. Null with no record to compare with.
   */
  #recordSet<S extends { seconds?: number; reps: number; repsRight?: number | null; weight: number; type: SetType }>(ex: RoutineExerciseDto, sets: S[]): S | null {
    const rec = ex.last?.record;
    if (!rec || !this.snap) return null;
    const bestKg = toDisplay(rec.weight, this.unit);
    // A unilateral set is as strong as its weaker side (DR-0040), like the server's record.
    // By time, the longer set wins; a record noted in reps before times existed says nothing about it.
    if (this.isTimed(ex) && rec.seconds === undefined) return null;
    const best = rec.seconds ?? rec.reps;
    const reps = (s: S) => s.seconds ?? (s.repsRight == null ? s.reps : Math.min(s.reps, s.repsRight));
    const beats = (s: S) => s.type !== 'warmup' && (s.weight > bestKg || (s.weight === bestKg && reps(s) > best));
    return sets.filter(beats).reduce<S | null>((top, s) => (!top || s.weight > top.weight || (s.weight === top.weight && reps(s) > reps(top)) ? s : top), null);
  }

  /** The first set not done yet: the one to highlight. */
  activeSet(ex: RoutineExerciseDto): number | null {
    return this.setNumbers(ex).find((n) => !this.row(ex.exerciseId, n)?.completed) ?? null;
  }

  get anyCompleted(): boolean {
    return Object.values(this.snap?.rows ?? {}).some((r) => r.completed);
  }

  /** Every visible set gets a row (with its own stable id) before the first render of the list. */
  #ensureRows(s: WorkoutSnapshot) {
    for (const ex of s.exercises) {
      for (let i = 1; i <= Math.max(ex.targetSets, 0); i++) this.#ensureRow(s, ex, i);
    }
  }

  #ensureRow(s: WorkoutSnapshot, ex: RoutineExerciseDto, n: number) {
    const k = rowKey(ex.exerciseId, n);
    const planned = ex.sets?.[n - 1];
    const type = planned?.type ?? 'normal';
    // Working sets start from the same set of the last session with this exercise (in any routine):
    // the reps and weight to beat are already in the boxes. Warm-ups keep their planned reps.
    const working = (ex.sets ?? []).slice(0, n).filter((p) => p.type !== 'warmup').length || n;
    const before = type === 'warmup' ? undefined : (ex.last?.sets?.[working - 1] ?? ex.last?.sets?.at(-1));
    // On a bodyweight exercise the box is the added weight, and sets logged before that distinction
    // existed may hold something else entirely: only a load the routine states explicitly is carried
    // over, never a past session's. Every other exercise keeps the number to beat in the box.
    const weight = this.isBodyweight(ex)
      ? planned?.weight !== undefined
        ? toDisplay(planned.weight, s.unit)
        : 0
      : planned?.weight !== undefined
        ? toDisplay(planned.weight, s.unit)
        : before
          ? toDisplay(before.weight, s.unit)
          : ex.last && type !== 'warmup'
            ? toDisplay(ex.last.weight, s.unit)
            : type === 'warmup'
              ? this.#warmup(ex, this.#plannedWorking(ex, s.unit), (ex.sets ?? []).slice(0, n - 1).filter((p) => p.type === 'warmup').length, s.unit).weight
              : 0;
    const existing = s.rows[k];
    const seconds = this.isTimed(ex) ? ((before && 'seconds' in before ? before.seconds : undefined) ?? plannedSeconds(ex.type, planned, ex.targetReps)) : undefined;
    // Opened before times existed: the sets still to do get theirs.
    if (existing && !existing.completed && seconds !== undefined) existing.seconds ??= seconds;
    if (existing && !(ex.last && existing.awaitingHistory && !existing.completed)) return;
    s.rows[k] = {
      id: existing?.id ?? crypto.randomUUID(),
      reps: seconds === undefined ? (before?.reps ?? planned?.reps ?? ex.targetReps) : 1,
      ...(seconds === undefined ? {} : { seconds }),
      ...(before && 'distanceM' in before && before.distanceM !== undefined ? { distanceM: before.distanceM } : {}),
      type,
      weight,
      ...(type === 'warmup' && planned?.weight === undefined ? { suggested: weight } : {}),
      completed: false,
      awaitingHistory: !ex.last && (type !== 'warmup' || planned?.weight === undefined),
    };
  }

  /** The weight the first working set of an exercise will start with, before any row exists. */
  #plannedWorking(ex: RoutineExerciseDto, unit: WeightUnit): number {
    const kg = ex.sets?.find((p) => p.type !== 'warmup')?.weight ?? ex.last?.sets?.[0]?.weight ?? ex.last?.weight;
    return kg === undefined ? 0 : toDisplay(kg, unit);
  }

  /** The next warm-up beside these sets: a step further, never lighter than the last one. Null where no load climbs. */
  #nextWarmup(ex: RoutineExerciseDto, rows: (SetRow | undefined)[], unit: WeightUnit): { weight: number; reps: number } | null {
    if (this.isTimed(ex) || this.isBodyweight(ex)) return null;
    const done = rows.filter((r) => r?.type === 'warmup');
    const next = this.#warmup(ex, rows.find((r) => r && r.type !== 'warmup')?.weight ?? 0, done.length, unit);
    return { ...next, weight: Math.max(next.weight, done.at(-1)?.weight ?? 0) };
  }

  /** What to put on a warm-up set; one held for time keeps the working weight out of it. */
  #warmup(ex: RoutineExerciseDto, working: number, index: number, unit: WeightUnit) {
    if (this.isTimed(ex)) return { weight: 0, reps: 1 };
    return warmupSet(working, index, unit, ex.equipment === 'barbell' ? barFor(ex.exerciseId, unit) : 0);
  }

  /** Exercises outside the original routine and older snapshots may have no history attached. */
  async loadExerciseHistory(exerciseId: string): Promise<void> {
    const snap = this.snap;
    const exercise = snap?.exercises.find((e) => e.exerciseId === exerciseId);
    if (!snap || snap.status !== 'in_progress' || !exercise || exercise.last || this.#historyRequested.has(exercise.id)) return;
    this.#historyRequested.add(exercise.id);
    try {
      const day = snap.day ?? localDay(new Date(snap.startedAt));
      const { data: { last } } = await cachedGet(
        `/workouts/exercise/${encodeURIComponent(exerciseId)}/last?day=${day}`, exerciseHistorySchema,
      );
      if (this.snap !== snap || !snap.exercises.includes(exercise) || snap.status !== 'in_progress') return;
      if (last) {
        exercise.last = last;
        this.#ensureRows(snap);
        await saveSnapshot(snap);
      }
    } catch {
      // The current workout remains usable without a history response.
      this.#historyRequested.delete(exercise.id);
    }
  }

  /** `onRemap` receives the new id when the server answered the start command with another workout of the day. */
  async init(onRemap: (newId: string) => void) {
    this.#tick = setInterval(() => (this.now = Date.now()), 1000);
    if (!(await session.require())) return;
    this.#unsubscribe = sync.onRemap((r) => {
      if (r.from === this.#id) onRemap(r.to);
    });
    const local = await loadSnapshot(this.#id);
    if (local && (await this.#lostPlan(local))) {
      await this.#buildFromServer();
      if (this.snap) return;
      this.error = null; // no signal: what is here still serves
    }
    if (local) {
      this.#ensureRows(local);
      this.snap = local;
      void this.#mergeServer(); // best effort; the local copy is already usable
      return;
    }
    await this.#buildFromServer();
  }

  destroy() {
    clearInterval(this.#tick);
    this.#unsubscribe?.();
  }

  /** A copy built without its routine (older versions did it with a workout of another day): only what was done is in it. */
  async #lostPlan(s: WorkoutSnapshot): Promise<boolean> {
    if (s.status !== 'in_progress' || !s.exercises.every((e) => e.targetSets === 0)) return false;
    return (await sync.outbox.pendingSetIds(this.#id)).size === 0 && !(await sync.outbox.hasPendingRemoval(this.#id));
  }

  /**
   * The routine a server workout follows. One still under way asks for its own: today's may be another, when it was
   * started yesterday or is not the day's.
   */
  async #planOf(status: WorkoutSnapshot['status'], routineDayId: string) {
    if (status === 'in_progress') {
      const own = await cachedGet(`/workouts/routine/${encodeURIComponent(routineDayId)}`, todayWorkoutResponseSchema).catch(() => null);
      return own?.data.kind === 'workout_day' ? own.data : null;
    }
    const today = await cachedGet('/workouts/today', todayWorkoutResponseSchema);
    return today.data.kind === 'workout_day' && today.data.existingWorkoutId === this.#id ? today.data : null;
  }

  /** Opens a workout this device has no local copy of (history, another device). Needs the server or the cache. */
  async #buildFromServer() {
    const id = this.#id;
    try {
      const detail = await api(`/workouts/${id}`, { schema: workoutDetailSchema });
      const plan = await this.#planOf(detail.workout.status, detail.workout.routineDayId);
      const dayName = plan?.routineDay.dayName ?? detail.routineDayName ?? UNNAMED;
      const u = plan?.weightUnit ?? session.user?.weightUnit ?? 'kg';
      // The plan first, then what was done outside it (an exercise added or replaced on the other device).
      const exercises: RoutineExerciseDto[] = [...mergeRepeated(plan?.exercises ?? [])];
      const seen = new Set(exercises.map((e) => e.exerciseId));
      for (const e of detail.entries) {
        if (seen.has(e.exerciseId)) continue;
        seen.add(e.exerciseId);
        exercises.push(outsidePlan(e, exercises.length + 1, plan ? detail.entries : null));
      }
      const built: WorkoutSnapshot = {
        workoutId: id,
        routineDayId: detail.workout.routineDayId,
        dayName,
        exercises,
        rows: {},
        status: detail.workout.status,
        unit: u,
        startedAt: Date.parse(detail.workout.startedAt),
        day: loggedForDay(detail.workout),
        endedAt: detail.workout.completedAt ? Date.parse(detail.workout.completedAt) : undefined,
      };
      for (const e of detail.entries) {
        if (e.dropIndex > 0) {
          const parent = built.rows[rowKey(e.exerciseId, e.setNumber)];
          if (parent) (parent.drops ??= [])[e.dropIndex - 1] = { id: e.id, reps: e.reps, weight: toDisplay(e.weight, u), completed: e.completed };
          continue;
        }
        built.rows[rowKey(e.exerciseId, e.setNumber)] = {
          id: e.id,
          reps: e.reps,
          repsRight: splitRight(e),
          weight: toDisplay(e.weight, u),
          bodyWeightKg: e.bodyWeightKgAtSet,
          ...(e.durationSeconds == null ? {} : { seconds: e.durationSeconds }),
          ...(e.distanceM == null ? {} : { distanceM: e.distanceM }),
          completed: e.completed,
          type: e.setType,
        };
      }
      this.#ensureRows(built);
      await saveSnapshot(built);
      this.snap = built;
    } catch (e) {
      this.error =
        e instanceof ApiRequestError ? e.message : t('workout.notOnDevice');
    }
  }

  /** Brings in what another device did while this screen was open: sets, removals, or the whole workout deleted. */
  catchUp(): void {
    if (!this.gone) void this.#mergeServer();
  }

  /** Deleted on another device but kept on this one: the server gets it again, whole. */
  async saveAgain(): Promise<void> {
    const snap = this.snap;
    if (!snap) return;
    this.gone = false;
    await sync.outbox.dropWorkout(this.#id);
    await sync.enqueue({ type: 'start-workout', id: this.#id, routineDayId: snap.routineDayId, ...(snap.day ? { date: snap.day } : { startedOn: localDay(new Date(snap.startedAt)) }) });
    for (const ex of snap.exercises) {
      for (const n of this.setNumbers(ex)) {
        const r = this.row(ex.exerciseId, n);
        if (!r?.completed) continue;
        await this.#send(ex.exerciseId, n, r, true);
        for (const [i, d] of (r.drops ?? []).entries()) if (d.completed) await this.#sendDrop(ex.exerciseId, n, i, d);
      }
    }
    if (snap.status === 'completed') {
      const durationSeconds = snap.endedAt ? Math.round((snap.endedAt - snap.startedAt) / 1000) : 0;
      await sync.enqueue({ type: 'finish-workout', workoutId: this.#id, ...(durationSeconds > 0 ? { durationSeconds } : {}) });
    }
    await saveSnapshot(snap);
  }

  /** Brings in what the server knows, without touching sets that still have a pending local change. */
  async #mergeServer(again = 2): Promise<void> {
    const snap = this.snap;
    if (!snap) return;
    const starting = await sync.outbox.hasPendingStart(this.#id);
    try {
      // What was waiting when the question was asked, or was queued since, may be missing from the answer even if it
      // has been sent by now.
      const pending = await sync.outbox.pendingSetIds(this.#id);
      const removing = await sync.outbox.hasPendingRemoval(this.#id);
      for (const f of await sync.outbox.failed()) if (f.command.type === 'upsert-set') pending.add(f.command.set.id);
      const asked = sync.outbox.changes;
      const askedAt = Date.now();
      const detail = await api(`/workouts/${this.#id}`, { schema: workoutDetailSchema, timeoutMs: 6000 });
      if (removing || (await sync.outbox.hasPendingRemoval(this.#id))) return;
      if (sync.outbox.changes !== asked) return again > 0 ? this.#mergeServer(again - 1) : undefined;
      for (const e of detail.entries) {
        const k = rowKey(e.exerciseId, e.setNumber);
        const mine = snap.rows[k];
        if (e.dropIndex > 0) {
          if (mine) mine.drops ??= [];
          // Read back after assigning: the plain array would not reach the screen.
          const drops = mine?.drops;
          if (drops && !pending.has(drops[e.dropIndex - 1]?.id ?? '')) drops[e.dropIndex - 1] = { id: e.id, reps: e.reps, weight: toDisplay(e.weight, snap.unit), completed: e.completed };
          continue;
        }
        if (mine && pending.has(mine.id)) continue;
        // Added on another device. One removed here is not brought back: its sets are still in this copy.
        if (!mine && !snap.exercises.some((x) => x.exerciseId === e.exerciseId)) {
          snap.exercises = [...snap.exercises, outsidePlan(e, snap.exercises.length + 1, snap.exercises.some((x) => x.targetSets > 0) ? detail.entries : null)];
        }
        snap.rows[k] = {
          id: e.id,
          reps: e.reps,
          repsRight: splitRight(e),
          weight: toDisplay(e.weight, snap.unit),
          // What the server kept wins over a local guess; a set it has no capture for keeps ours.
          bodyWeightKg: e.bodyWeightKgAtSet ?? mine?.bodyWeightKg ?? null,
          ...(e.durationSeconds == null ? {} : { seconds: e.durationSeconds }),
          ...(e.distanceM == null ? {} : { distanceM: e.distanceM }),
          completed: e.completed,
          type: e.setType,
          drops: mine?.drops,
        };
      }
      this.#dropRemoved(snap, detail.entries, pending, askedAt);
      // Copies saved before the server sent the name.
      if (detail.routineDayName && snap.dayName === UNNAMED) snap.dayName = detail.routineDayName;
      // Copies rebuilt from the server before it was read from there.
      snap.day ??= loggedForDay(detail.workout);
      if (detail.workout.completedAt) {
        // Both ends together: a corrected duration can move the start too.
        snap.startedAt = Date.parse(detail.workout.startedAt);
        snap.endedAt = Date.parse(detail.workout.completedAt);
      }
      if (detail.workout.status === 'completed' && !snap.editing) snap.status = 'completed';
      await saveSnapshot(snap);
    } catch (e) {
      if (!starting && e instanceof ApiRequestError && e.code === 'WorkoutNotFoundError') this.gone = true;
      /* offline or the start command has not reached the server yet: keep the local copy */
    }
  }

  /**
   * What was done here and the server no longer has was removed on another device: a drop goes, a set is to do again (or
   * goes, when the plan does not ask for it). One just ticked may still be on its way to the queue, so it is left alone.
   */
  #dropRemoved(snap: WorkoutSnapshot, entries: readonly { exerciseId: string; setNumber: number; dropIndex: number }[], pending: Set<string>, askedAt: number) {
    const at = (key: string, drop: number) => `${key}/${drop}`;
    const there = new Set(entries.map((e) => at(rowKey(e.exerciseId, e.setNumber), e.dropIndex)));
    const gone = (key: string, drop: number, r: { id: string; completed: boolean; doneAt?: number }) =>
      r.completed && !there.has(at(key, drop)) && !pending.has(r.id) && (r.doneAt ?? 0) < askedAt - 5000;
    for (const ex of snap.exercises) {
      for (const n of this.setNumbers(ex)) {
        const key = rowKey(ex.exerciseId, n);
        const r = snap.rows[key];
        if (!r) continue;
        if (r.drops?.some((d, i) => gone(key, i + 1, d))) r.drops = r.drops.filter((d, i) => !gone(key, i + 1, d));
        if (!gone(key, 0, r)) continue;
        if (n > ex.targetSets) delete snap.rows[key];
        // A new id: the old one may live on under another number.
        else snap.rows[key] = { ...r, id: crypto.randomUUID(), completed: false, doneAt: undefined };
      }
    }
  }

  /** Writes the local copy, then queues the change for the server. Works with no signal. */
  async commit(exerciseId: string, setNumber: number, completed: boolean) {
    const snap = this.snap;
    const r = snap?.rows[rowKey(exerciseId, setNumber)];
    if (!snap || !r) return;
    const was = r.completed;
    r.awaitingHistory = false;
    r.completed = completed;
    r.doneAt = completed ? Date.now() : undefined;
    this.#capture(exerciseId, r);
    // Both at once: closed in between, the tick would be here and never on its way.
    await Promise.all([this.#send(exerciseId, setNumber, r, completed), saveSnapshot(snap)]);
    if (completed) {
      const ex = snap.exercises.find((e) => e.exerciseId === exerciseId);
      // Once per set: ticking it, not re-sending an edit.
      if (ex && !was && this.live) this.#reactToSet(ex, setNumber);
      // A drop set goes on with no rest: the timer waits for its last drop.
      if (!r.drops?.some((d) => !d.completed)) this.#startRest(ex, r.type === 'warmup');
    }
  }

  #startRest(ex: RoutineExerciseDto | undefined, warmup = false) {
    // Sets still to do: the Coach talks during the rest and calls you back to the bar when it ends.
    if (!this.live) return;
    const full = ex?.restSeconds ?? REST_SECONDS;
    const moreWarmups = warmup && ex && this.setNumbers(ex).some((n) => { const o = this.row(ex.exerciseId, n); return o?.type === 'warmup' && !o.completed; });
    const rest = moreWarmups ? Math.min(full, WARMUP_REST_SECONDS) : full;
    if (rest <= 0) return restTimer.skip();
    restTimer.start(rest, this.pendingSets > 0 ? { exercise: ex?.exerciseName } : undefined);
  }

  // Drops of a drop set (DR-0033): rows with the set's number and `dropIndex` 1, 2, 3…, sent on their own.

  /** Adds a weight drop under a drop set: 25 % lighter than the weight before it, same reps. */
  async addDrop(ex: RoutineExerciseDto, n: number) {
    const snap = this.snap;
    const r = this.row(ex.exerciseId, n);
    if (!snap || !r || r.type !== 'drop' || (r.drops?.length ?? 0) >= MAX_DROPS) return;
    const prev = r.drops?.at(-1) ?? r;
    // Assigned, not pushed: `(r.drops ??= []).push()` writes to the plain array and the screen never hears of the first drop.
    r.drops = [...(r.drops ?? []), { id: crypto.randomUUID(), reps: prev.reps, weight: dropWeight(prev.weight, snap.unit), completed: false }];
    // One more drop to do: the rest started by the last tick no longer applies.
    restTimer.skip();
    await saveSnapshot(snap);
  }

  /** Ticks or unticks one drop; the rest timer starts once the set and all its drops are done. */
  async commitDrop(ex: RoutineExerciseDto, n: number, i: number, completed: boolean) {
    const snap = this.snap;
    const r = this.row(ex.exerciseId, n);
    const d = r?.drops?.[i];
    if (!snap || !r || !d) return;
    d.completed = completed;
    d.doneAt = completed ? Date.now() : undefined;
    await Promise.all([this.#sendDrop(ex.exerciseId, n, i, d), saveSnapshot(snap)]);
    if (completed && r.completed && r.drops!.every((x) => x.completed)) this.#startRest(ex);
  }

  /** Editing a ticked drop re-sends it; an open one only updates the local copy. */
  async editedDrop(ex: RoutineExerciseDto, n: number, i: number) {
    const snap = this.snap;
    const d = this.row(ex.exerciseId, n)?.drops?.[i];
    if (!snap || !d) return;
    if (d.completed) await this.#sendDrop(ex.exerciseId, n, i, d);
    else await saveSnapshot(snap);
  }

  /** Removes one drop; later drops move up one, here and on the server. */
  async removeDrop(ex: RoutineExerciseDto, n: number, i: number) {
    const snap = this.snap;
    const r = this.row(ex.exerciseId, n);
    if (!snap || !r?.drops?.[i]) return;
    r.drops.splice(i, 1);
    await saveSnapshot(snap);
    // Like a set: the later ones are rewritten and the last position goes.
    for (let j = i; j < r.drops.length; j++) await this.#sendDrop(ex.exerciseId, n, j, r.drops[j]!);
    await sync.enqueue({ type: 'remove-set', workoutId: this.#id, exerciseId: ex.exerciseId, setNumber: n, drop: r.drops.length + 1 });
  }

  #sendDrop(exerciseId: string, setNumber: number, i: number, d: DropRow) {
    return sync.enqueue({
      type: 'upsert-set',
      workoutId: this.#id,
      set: {
        id: d.id,
        exerciseId,
        setNumber,
        dropIndex: i + 1,
        reps: d.reps,
        weight: d.weight,
        weightUnit: this.snap!.unit,
        completed: d.completed,
        notes: null,
        setType: 'drop',
        bodyWeightKgAtSet: null,
      },
    });
  }

  /** Editing a set that is already completed re-sends it; editing an open one only updates the local copy. */
  async edited(exerciseId: string, setNumber: number) {
    const snap = this.snap;
    const r = snap?.rows[rowKey(exerciseId, setNumber)];
    if (!snap || !r) return;
    r.awaitingHistory = false;
    if (r.completed) await this.commit(exerciseId, setNumber, true);
    else {
      // Getting the next set ready: no need for the Coach to call you back.
      restTimer.stopNag();
      await saveSnapshot(snap);
    }
  }

  /**
   * Carry an edited weight into other open sets of the same type. The Coach also reacts to a
   * decrease from last session, once per exercise in a workout.
   */
  weightChanged(ex: RoutineExerciseDto, n: number) {
    const r = this.row(ex.exerciseId, n);
    if (!r) return;
    const type = r.type ?? 'normal';
    for (const number of this.setNumbers(ex)) {
      if (number === n) continue;
      const other = this.row(ex.exerciseId, number);
      // Each warm-up has its own step.
      if (type === 'warmup') break;
      if (other && !other.completed && (other.type ?? 'normal') === type) other.weight = r.weight;
    }
    if (type !== 'warmup') this.#followWorking(ex);

    const before = this.lastWeightFor(ex, n);
    if (before !== null && r.weight > 0 && r.weight < before && !this.#dropped.has(ex.exerciseId)) {
      if (this.live && coachSay('weightDrop', { exercise: ex.exerciseName, weight: `${weightText(r.weight)} ${this.unit}`, reps: r.reps })) this.#dropped.add(ex.exerciseId);
    }
  }

  /**
   * The weight this exercise is due to go up to (DR-0021), in the person's unit: every set reached its reps last time.
   * A routine that still states less than was lifted last time is offered that weight, mastered or not.
   * Null once a working set is done, when the boxes hold another weight, or when the last time is too long ago to push.
   */
  stepUp(ex: RoutineExerciseDto): { from: number; to: number; mastered: boolean } | null {
    if (!this.live || !ex.last?.sets || !this.#loaded(ex) || daysSince(ex.last.date) > STEP_UP_DAYS) return null;
    const working = this.setNumbers(ex).map((n) => ({ n, r: this.row(ex.exerciseId, n) })).filter((s) => s.r && s.r.type !== 'warmup');
    if (working.some((s) => s.r!.completed)) return null;
    const sets = ex.last.sets.map((s) => ({ weight: toDisplay(s.weight, this.unit), reps: s.reps }));
    const from = mainWeight(sets);
    const mastered = masteredWeight(sets, working.map((s) => this.#targetReps(ex, s.n))) !== null;
    const behind = this.#behindPlan(ex, working, from);
    if (!behind && !(mastered && working.some((s) => s.r!.weight === from))) return null;
    const to = mastered ? nextWeight(from, this.unit, ex.equipment, ex.muscleGroup) : from;
    return to <= maxWeight(this.unit) ? { from, to, mastered } : null;
  }

  /** Every working set still holds the one weight the routine states, and it is less than the last session's. */
  #behindPlan(ex: RoutineExerciseDto, working: { n: number; r: SetRow | undefined }[], last: number): boolean {
    const stated = working.map((s) => ex.sets?.[s.n - 1]?.weight);
    const [first] = stated;
    return first !== undefined && first > 0 && toDisplay(first, this.unit) < last && working.every((s, i) => stated[i] === first && s.r!.weight === toDisplay(first, this.unit));
  }

  /** The weight its working sets carry today, in the unit shown; 0 when there is none to say. */
  todayWeight(ex: RoutineExerciseDto): number {
    return mainWeight(this.setNumbers(ex).map((n) => this.row(ex.exerciseId, n)).filter((r) => !!r && r.type !== 'warmup') as { weight: number }[]);
  }

  /** Whether progress on it is measured in weight: not on a hold, a run, a push-up or a band. */
  #loaded(ex: RoutineExerciseDto): boolean {
    return !this.isTimed(ex) && !this.isBodyweight(ex) && ex.equipment !== 'band';
  }

  /**
   * Same rule where there is no weight to raise (DR-0021): one more rep on a push-up, five more seconds on a hold.
   * The boxes must still hold what was done last time. Past two minutes or 30 reps, more of the same adds little.
   */
  goFurther(ex: RoutineExerciseDto): { by: 'reps' | 'seconds'; add: number } | null {
    const last = ex.last?.sets;
    if (!this.live || !last || this.#loaded(ex) || ex.type === 'distance_duration' || daysSince(ex.last!.date) > STEP_UP_DAYS) return null;
    const timed = this.isTimed(ex);
    const working = this.setNumbers(ex).map((n) => ({ n, r: this.row(ex.exerciseId, n) })).filter((s) => s.r && s.r.type !== 'warmup');
    if (!working.length || last.length < working.length) return null;
    const due = working.every(({ n, r }, i) => {
      const before = timed ? last[i]!.seconds : last[i]!.reps;
      const now = timed ? r!.seconds : r!.reps;
      const target = timed ? plannedSeconds(ex.type, ex.sets?.[n - 1], ex.targetReps) : this.#targetReps(ex, n);
      return !r!.completed && before !== undefined && now === before && before >= target && before < (timed ? MAX_HOLD_SECONDS : MAX_REPS);
    });
    return due ? (timed ? { by: 'seconds', add: 5 } : { by: 'reps', add: 1 }) : null;
  }

  async takeFurther(ex: RoutineExerciseDto) {
    const more = this.goFurther(ex);
    if (!this.snap || !more) return;
    for (const n of this.setNumbers(ex)) {
      const r = this.row(ex.exerciseId, n);
      if (!r || r.type === 'warmup') continue;
      if (more.by === 'seconds') r.seconds = (r.seconds ?? 0) + more.add;
      else {
        r.reps += more.add;
        if (r.repsRight != null) r.repsRight += more.add;
      }
      r.awaitingHistory = false;
    }
    await saveSnapshot(this.snap);
  }

  /** Puts the heavier weight on the sets that had the old one; after mastering it, back at the reps the plan asks for. */
  async takeStepUp(ex: RoutineExerciseDto) {
    const step = this.stepUp(ex);
    if (!this.snap || !step) return;
    const rows = this.setNumbers(ex).map((n) => ({ n, r: this.row(ex.exerciseId, n) })).filter((s) => s.r && s.r.type !== 'warmup');
    const behind = this.#behindPlan(ex, rows, step.from);
    for (const { n, r } of rows) {
      if (!r || (!behind && r.weight !== step.from)) continue;
      r.weight = step.to;
      if (step.mastered) r.reps = this.#targetReps(ex, n);
      r.awaitingHistory = false;
    }
    this.#followWorking(ex);
    await saveSnapshot(this.snap);
  }

  #targetReps(ex: RoutineExerciseDto, n: number): number {
    return ex.sets?.[n - 1]?.reps ?? ex.targetReps;
  }

  /** A record beats a better-than-last-time set, then a set worse than the previous one today, then "set done". */
  #reactToSet(ex: RoutineExerciseDto, n: number) {
    const r = this.row(ex.exerciseId, n);
    if (!r) return;
    const timed = r.seconds !== undefined;
    const last = this.lastSetFor(ex, n);
    const known = ex.last?.record;
    // Seconds are compared where reps would be, and only with other times.
    const rec = timed && known?.seconds === undefined ? undefined : known;
    const mark = <S extends { reps: number; seconds?: number }>(s: S) => ({ ...s, reps: s.seconds ?? s.reps });
    const earlier = this.doneSets(ex).filter((s) => s.n !== n);
    const previous = earlier.filter((s) => s.n < n && s.type !== 'warmup').at(-1) ?? null;
    const reaction = reactToSet(
      { weight: r.weight, reps: r.seconds ?? r.reps, type: r.type },
      last && (!timed || last.seconds !== undefined) ? mark(last) : null,
      rec ? { weight: toDisplay(rec.weight, this.unit), reps: rec.seconds ?? rec.reps } : null,
      earlier.map(mark),
      previous && mark(previous),
    );
    coachSay(reaction, {
      exercise: ex.exerciseName,
      // The Coach skips the lines that need a figure this set does not have: no "0 kg", no reps on a plank.
      ...(r.weight > 0 ? { weight: `${weightText(r.weight)} ${this.unit}` } : {}),
      ...(timed ? {} : { reps: r.reps }),
      ...(previous && previous.weight > 0 ? { prevWeight: `${weightText(previous.weight)} ${this.unit}` } : {}),
      ...(previous && !timed ? { prevReps: previous.reps } : {}),
    });
  }

  /** Warm-ups always come first, in order; working sets keep their order after them. */
  #groupedOrder(ex: RoutineExerciseDto, nums = this.setNumbers(ex)): number[] {
    return [
      ...nums.filter((k) => this.row(ex.exerciseId, k)?.type === 'warmup'),
      ...nums.filter((k) => this.row(ex.exerciseId, k)?.type !== 'warmup'),
    ];
  }

  /** Marks a set as warm-up, drop set, to failure or normal; a completed set is re-sent. */
  async retype(exerciseId: string, setNumber: number, type: SetType) {
    const r = this.snap?.rows[rowKey(exerciseId, setNumber)];
    if (!r) return;
    // Only a drop set has drops: leaving the type drops them, last first so the server never shifts one.
    if (type !== 'drop' && r.drops?.length) {
      for (let i = r.drops.length; i >= 1; i--) {
        await sync.enqueue({ type: 'remove-set', workoutId: this.#id, exerciseId, setNumber, drop: i });
      }
      r.drops = undefined;
    }
    const was = r.type ?? 'normal';
    r.type = type;
    const ex = this.snap?.exercises.find((e) => e.exerciseId === exerciseId);
    if (ex) {
      const nums = this.setNumbers(ex);
      if (!r.completed && (type === 'warmup') !== (was === 'warmup')) this.#fitToType(ex, r, nums);
      const order = this.#groupedOrder(ex, nums);
      if (order.some((k, i) => k !== nums[i])) {
        r.awaitingHistory = false;
        if (!r.completed) restTimer.stopNag();
        await this.reorderSets(ex, order);
        return;
      }
    }
    await this.edited(exerciseId, setNumber);
  }

  /** A set still to do that becomes a warm-up, or stops being one, takes the load of its new kind; one typed by hand stays. */
  #fitToType(ex: RoutineExerciseDto, r: SetRow, nums: number[]) {
    const others = nums.map((k) => this.row(ex.exerciseId, k)).filter((o) => o && o.id !== r.id);
    const working = others.find((o) => o!.type !== 'warmup');
    if (!working || !this.snap) return;
    const load = r.type !== 'warmup' ? working : r.weight === working.weight ? this.#nextWarmup(ex, others, this.snap.unit) : null;
    if (load && !this.isTimed(ex) && !this.isBodyweight(ex)) Object.assign(r, { weight: load.weight, reps: load.reps, suggested: r.type === 'warmup' ? load.weight : undefined });
  }

  /** Warm-ups still to do that nobody typed over move with the working weight. */
  #followWorking(ex: RoutineExerciseDto) {
    const before: SetRow[] = [];
    for (const n of this.setNumbers(ex)) {
      const r = this.row(ex.exerciseId, n);
      if (r?.type !== 'warmup') continue;
      if (!r.completed && r.weight === r.suggested) {
        const working = this.setNumbers(ex).map((k) => this.row(ex.exerciseId, k)).find((o) => o && o.type !== 'warmup');
        const next = working && this.#nextWarmup(ex, [...before, working], this.unit);
        if (next) r.weight = r.suggested = next.weight;
      }
      before.push(r);
    }
  }

  // Changes to the exercise list belong to this workout only: the routine it came from is never touched.

  /** New order of the exercises for this session. */
  async reorder(next: RoutineExerciseDto[]) {
    const snap = this.snap;
    if (!snap) return;
    snap.exercises = next.map((e, i) => ({ ...e, exerciseOrder: i + 1 }));
    await saveSnapshot(snap);
  }

  /** Adds an exercise to this session only (3 sets of 10 to start). */
  async addExercise(ex: SessionExercise) {
    const snap = this.snap;
    if (!snap || snap.exercises.some((e) => e.exerciseId === ex.id)) return;
    const added: RoutineExerciseDto = {
      id: crypto.randomUUID(),
      exerciseId: ex.id,
      exerciseName: ex.name,
      muscleGroup: ex.primaryMuscle,
      secondaryMuscles: ex.secondaryMuscles,
      equipment: ex.equipment,
      type: ex.exerciseType,
      isUnilateral: ex.isUnilateral,
      targetSets: 3,
      targetReps: 10,
      exerciseOrder: snap.exercises.length + 1,
    };
    snap.exercises = [...snap.exercises, added];
    await this.#prepareAddedExercise(snap, ex.id);
  }

  /** Swaps an exercise for another in this session; sets already logged for the old one stay in the history. */
  async replaceExercise(oldExerciseId: string, ex: SessionExercise) {
    const snap = this.snap;
    if (!snap || snap.exercises.some((e) => e.exerciseId === ex.id)) return;
    snap.exercises = snap.exercises.map((e) =>
      e.exerciseId === oldExerciseId
        ? { ...e, id: crypto.randomUUID(), exerciseId: ex.id, exerciseName: ex.name, muscleGroup: ex.primaryMuscle, secondaryMuscles: ex.secondaryMuscles, equipment: ex.equipment, type: ex.exerciseType, isUnilateral: ex.isUnilateral, last: null, sets: null }
        : e,
    );
    await this.#prepareAddedExercise(snap, ex.id);
  }

  async #prepareAddedExercise(snap: WorkoutSnapshot, exerciseId: string) {
    // A re-added exercise gets fresh drafts, but keeps any sets logged earlier in this workout.
    for (const [key, row] of Object.entries(snap.rows)) {
      if (key.startsWith(`${exerciseId}:`) && !row.completed && !row.drops?.some((drop) => drop.completed)) {
        delete snap.rows[key];
      }
    }
    this.#ensureRows(snap);
    await saveSnapshot(snap);
    void this.loadExerciseHistory(exerciseId);
  }

  /** Drops an exercise from this session's list. */
  async removeExercise(exerciseId: string) {
    const snap = this.snap;
    if (!snap) return;
    snap.exercises = snap.exercises.filter((e) => e.exerciseId !== exerciseId);
    await saveSnapshot(snap);
  }

  /** Puts back an exercise just removed, at its old place; its logged sets never left the snapshot. */
  async restoreExercise(ex: RoutineExerciseDto, index: number) {
    const snap = this.snap;
    if (!snap || snap.exercises.some((e) => e.exerciseId === ex.exerciseId)) return;
    const list = [...snap.exercises];
    list.splice(Math.max(0, Math.min(index, list.length)), 0, ex);
    snap.exercises = list.map((e, i) => ({ ...e, exerciseOrder: i + 1 }));
    this.#ensureRows(snap);
    await saveSnapshot(snap);
  }

  /** What this set weighed last session (in the user's unit), to compare against; null for warm-ups or no history. */
  lastWeightFor(ex: RoutineExerciseDto, n: number): number | null {
    return this.lastSetFor(ex, n)?.weight ?? null;
  }

  /** The same working set of last session (weight in the user's unit); null for warm-ups or no history. */
  lastSetFor(ex: RoutineExerciseDto, n: number): { weight: number; reps: number; seconds?: number } | null {
    const r = this.row(ex.exerciseId, n);
    if (!this.snap || !ex.last || r?.type === 'warmup') return null;
    const working = this.setNumbers(ex).filter((k) => k <= n && this.row(ex.exerciseId, k)?.type !== 'warmup').length || n;
    const set = ex.last.sets?.[working - 1];
    return { weight: toDisplay(set?.weight ?? ex.last.weight, this.snap.unit), reps: set?.reps ?? ex.last.reps, seconds: set ? set.seconds : ex.last.seconds };
  }

  /** Adds one more set to an exercise, copying the previous set's reps and weight. A warm-up takes the next step up to the working weight, and sits before the working sets. */
  async addSet(ex: RoutineExerciseDto, type: SetType = 'normal') {
    const snap = this.snap;
    if (!snap) return;
    const nums = this.setNumbers(ex);
    const n = (nums[nums.length - 1] ?? 0) + 1;
    const rows = nums.map((k) => snap.rows[rowKey(ex.exerciseId, k)]);
    const warmup = type === 'warmup' ? this.#nextWarmup(ex, rows, snap.unit) : null;
    const source = warmup ? { ...rows.at(-1), ...warmup } : rows.at(-1);
    // Same rule as a row created with the exercise: on a bodyweight lift the box is the added
    // weight, so only a load the routine states for this set is carried in, never the set before.
    const planned = ex.sets?.[n - 1]?.weight;
    const weight = this.isBodyweight(ex)
      ? planned !== undefined
        ? toDisplay(planned, snap.unit)
        : 0
      : (source?.weight ?? 0);
    snap.rows[rowKey(ex.exerciseId, n)] = {
      id: crypto.randomUUID(),
      reps: this.isTimed(ex) ? 1 : (source?.reps ?? ex.targetReps),
      ...(this.isTimed(ex) ? { seconds: source?.seconds ?? plannedSeconds(ex.type, ex.sets?.[n - 1], ex.targetReps) } : {}),
      ...(source?.distanceM === undefined ? {} : { distanceM: source.distanceM }),
      weight,
      ...(warmup ? { suggested: weight } : {}),
      completed: false,
      ...(type !== 'normal' ? { type } : {}),
    };
    if (type === 'warmup') {
      const nextNums = [...nums, n];
      const order = this.#groupedOrder(ex, nextNums);
      if (order.some((k, i) => k !== nextNums[i])) {
        await this.reorderSets(ex, order);
        return;
      }
    }
    await saveSnapshot(snap);
  }

  /**
   * Removes one set from this session; later sets move up one number, here and on the server. Works with no signal.
   * The server is sent the later sets in their new place and then the removal of the last one. Asking it to remove
   * number `n` and shift the rest is not safe to repeat: when only the answer is lost, the second try takes one more set.
   */
  async removeSet(ex: RoutineExerciseDto, n: number) {
    const snap = this.snap;
    if (!snap) return;
    const nums = this.setNumbers(ex);
    const last = nums[nums.length - 1] ?? 0;
    if (nums.length <= 1 || n < 1 || n > last) return;
    const before = nums.map((k) => snap.rows[rowKey(ex.exerciseId, k)]);
    for (let k = n; k < last; k++) {
      const next = snap.rows[rowKey(ex.exerciseId, k + 1)];
      if (next) snap.rows[rowKey(ex.exerciseId, k)] = next;
      else delete snap.rows[rowKey(ex.exerciseId, k)];
    }
    delete snap.rows[rowKey(ex.exerciseId, last)];
    snap.exercises = snap.exercises.map((e) =>
      e.exerciseId === ex.exerciseId
        ? { ...e, targetSets: Math.min(e.targetSets, last - 1), sets: e.sets ? e.sets.filter((_, i) => i !== n - 1) : e.sets }
        : e,
    );
    await saveSnapshot(snap);
    for (let k = n; k < last; k++) await this.#resend(ex.exerciseId, k, snap.rows[rowKey(ex.exerciseId, k)], before[k - 1]);
    await sync.enqueue({ type: 'remove-set', workoutId: this.#id, exerciseId: ex.exerciseId, setNumber: last });
    restTimer.stopNag();
  }

  /**
   * New order for an exercise's sets, given as the old set numbers in their new order. The server keys sets by
   * (exercise, number), so every slot whose content changed is re-sent: completed sets as completed, others un-completed.
   */
  async reorderSets(ex: RoutineExerciseDto, order: number[]) {
    const snap = this.snap;
    if (!snap) return;
    const before = order.map((_, i) => snap.rows[rowKey(ex.exerciseId, i + 1)]);
    const moved = order.map((n) => snap.rows[rowKey(ex.exerciseId, n)]);
    moved.forEach((r, i) => {
      if (r) snap.rows[rowKey(ex.exerciseId, i + 1)] = r;
    });
    await saveSnapshot(snap);
    for (let i = 0; i < moved.length; i++) await this.#resend(ex.exerciseId, i + 1, moved[i], before[i]);
  }

  /** Sends a set that now stands where another one was, with its drops. */
  async #resend(exerciseId: string, setNumber: number, now: SetRow | undefined, was: SetRow | undefined) {
    if (!now || now === was) return;
    if (now.completed || was?.completed) await this.#send(exerciseId, setNumber, now, now.completed);
    // Drops travel with their set: the slot's old drops beyond the new count go, the rest are rewritten.
    const nowDrops = now.drops ?? [];
    for (let j = was?.drops?.length ?? 0; j > nowDrops.length; j--) {
      await sync.enqueue({ type: 'remove-set', workoutId: this.#id, exerciseId, setNumber, drop: j });
    }
    for (let j = 0; j < nowDrops.length; j++) await this.#sendDrop(exerciseId, setNumber, j, nowDrops[j]!);
  }

  #send(exerciseId: string, setNumber: number, r: SetRow, completed: boolean) {
    this.#capture(exerciseId, r);
    return sync.enqueue({
      type: 'upsert-set',
      workoutId: this.#id,
      set: {
        id: r.id,
        exerciseId,
        setNumber,
        dropIndex: 0,
        reps: r.seconds === undefined ? r.reps : 1,
        durationSeconds: r.seconds,
        // Null says "cleared"; only cardio has one to clear.
        ...(this.snap!.exercises.find((e) => e.exerciseId === exerciseId)?.type === 'distance_duration' ? { distanceM: r.distanceM ?? null } : {}),
        repsRight: this.#repsRight(exerciseId, r),
        weight: r.weight,
        weightUnit: this.snap!.unit,
        completed,
        notes: null,
        setType: r.type ?? 'normal',
        bodyWeightKgAtSet: r.bodyWeightKg ?? null,
      },
    });
  }

  /** Cancels the workout in progress: nothing of it is kept, here or on the server. Works with no signal. */
  async cancel(): Promise<void> {
    if (!this.snap || this.isCompleted) return;
    this.cancelling = true;
    await cancelWorkoutById(this.#id);
    await goto('/dashboard', { replaceState: true });
  }

  /** Duration of a finished workout, in seconds. */
  get finishedSeconds(): number | null {
    const s = this.snap;
    return s?.endedAt && s.endedAt > s.startedAt ? Math.round((s.endedAt - s.startedAt) / 1000) : null;
  }

  /**
   * Exercises where this session beat the all-time best known when it started (heavier, or as heavy
   * with more reps). Null when there is nothing to compare with (e.g. opened from another device).
   */
  get records(): number | null {
    const exs = (this.snap?.exercises ?? []).filter((e) => e.last?.record);
    if (!exs.length) return null;
    return exs.filter((e) => this.doneSets(e).some((s) => s.record)).length;
  }

  /** Opens a finished workout to fix sets or duration; saving finishes it again. */
  async reopen() {
    const snap = this.snap;
    if (!snap || snap.status !== 'completed') return;
    snap.status = 'in_progress';
    snap.editing = true;
    await saveSnapshot(snap);
  }

  /** Planned sets still not ticked: finishing with them left is allowed, after a warning. */
  get pendingSets(): number {
    return (this.snap?.exercises ?? []).reduce((n, e) => n + this.progress(e).total - this.progress(e).done, 0);
  }

  /**
   * How long the session took, by the clock, and what we would suggest instead when the clock can't be
   * trusted: a past day (no clock at all), or a timer left running long after the last set.
   */
  get duration(): { clockSeconds: number | null; suggestedSeconds: number; doubtful: boolean } {
    const snap = this.snap;
    if (!snap) return { clockSeconds: null, suggestedSeconds: 0, doubtful: false };
    const rows = Object.values(snap.rows).filter((r) => r.completed);
    // The work of each set done (its own time when it has one) plus its rest, and five minutes to get going.
    const work = snap.exercises.reduce(
      (n, e) => n + this.doneSets(e).reduce((m, s) => m + (s.seconds ?? 45) + (e.restSeconds ?? REST_SECONDS), 0),
      300,
    );
    const estimate = Math.max(10, Math.min(360, Math.round(work / 300) * 5)) * 60;
    const before = snap.endedAt ? Math.round((snap.endedAt - snap.startedAt) / 1000) : 0;
    if (snap.editing && before > 0) return { clockSeconds: null, suggestedSeconds: before, doubtful: false };
    if (snap.day) return { clockSeconds: null, suggestedSeconds: estimate, doubtful: true };
    const clock = Math.max(60, Math.round((Date.now() - snap.startedAt) / 1000));
    const lastDone = Math.max(0, ...rows.map((r) => r.doneAt ?? 0));
    // Done the last set and walked away: the session ended a few minutes after it, not now.
    const byLastSet = lastDone > snap.startedAt ? Math.round((lastDone - snap.startedAt) / 1000) + 300 : estimate;
    const doubtful = clock > 3 * 3600 || (lastDone > 0 && Date.now() - lastDone > 30 * 60 * 1000);
    return { clockSeconds: clock, suggestedSeconds: doubtful ? Math.min(byLastSet, clock) : clock, doubtful };
  }

  async finish(durationSeconds?: number): Promise<boolean> {
    const snap = this.snap;
    if (!snap) return false;
    if (!this.anyCompleted) {
      this.error = t('workout.logOneSet');
      return false;
    }
    this.finishing = true;
    this.error = null;
    if (!snap.editing) justFinished = this.#id;
    snap.status = 'completed';
    snap.editing = false;
    if (durationSeconds) {
      // Longer than the clock: the session began before the app was opened. It ends now, never in the future.
      snap.endedAt = Math.min(snap.startedAt + durationSeconds * 1000, Date.now());
      snap.startedAt = snap.endedAt - durationSeconds * 1000;
    } else snap.endedAt ??= Date.now();
    await saveSnapshot(snap);
    await sync.enqueue({ type: 'finish-workout', workoutId: this.#id, durationSeconds });
    await setActiveWorkoutId(null);
    restTimer.skip();
    setClock.cancel();
    coachSay('finish');
    this.finishing = false;
    // The summary is the reward: time, volume, records and sharing.
    await goto(`/workout/${this.#id}`, { replaceState: true });
    return true;
  }
}
