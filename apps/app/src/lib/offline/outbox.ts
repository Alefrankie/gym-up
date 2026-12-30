// Offline outbox (ADR-025, amended by ADR-027 section 5).
//
// Every mutation of a live workout is a command. Commands are stored in IndexedDB first and sent to the
// server later, one at a time and in order. Replaying a command is always safe because the API upserts by
// client-generated id, so "at least once" delivery cannot duplicate data.
//
// Outcomes of a send attempt:
//   ok            the command is removed
//   network / 5xx / 408 / 429   it stays; attempts grows and the next try is delayed (exponential, max 5 min)
//                 after a plain 500 the other lanes go on: that command is the problem, not the server
//   401           it stays and draining stops (the user must sign in again); attempts do not grow
//   other 4xx     the server rejected it for good: it moves to `failed` and draining continues
//
// A command can be replaced or dropped while it is being sent. Then its outcome is about something nobody wants any
// more: the newer command stays in its place and is sent next, and a dropped one does not come back.

import type { LogMealRequest, UpdateMealRequest, UpsertSetRequest } from '@gym-up/contracts';
import { ApiRequestError, NetworkError } from '../api/errors';
import { idb } from './idb';

export type Command =
  | { type: 'start-workout'; id: string; routineDayId: string; date?: string; startedOn?: string }
  | { type: 'upsert-set'; workoutId: string; set: UpsertSetRequest }
  | { type: 'remove-set'; workoutId: string; exerciseId: string; setNumber: number; drop?: number }
  | { type: 'finish-workout'; workoutId: string; durationSeconds?: number }
  | { type: 'discard-workout'; workoutId: string }
  | { type: 'mark-supplement'; supplementId: string; day: string; taken: boolean }
  | { type: 'favorite-exercise'; exerciseId: string; favorite: boolean }
  | { type: 'set-exercise-note'; exerciseId: string; note: string }
  | { type: 'log-meal'; meal: LogMealRequest }
  | { type: 'edit-meal'; mealId: string; changes: UpdateMealRequest }
  | { type: 'delete-meal'; mealId: string }
  | { type: 'calorie-goal'; goal: number | null };

export interface OutboxItem {
  seq?: number;
  command: Command;
  createdAt: number;
  attempts: number;
  /** Epoch ms before which the item is not retried (unless drained with `force`). */
  nextAttemptAt: number;
}

export interface FailedItem extends OutboxItem {
  seq: number;
  error: string;
  status: number;
}

/** The server answered `start-workout` with another workout (one per user per day): ids must be remapped. */
export interface Remap {
  from: string;
  to: string;
}

export type Sender = (command: Command) => Promise<{ remap?: Remap } | void>;

export interface DrainResult {
  sent: number;
  failed: number;
  remaining: number;
  /** Why something is still waiting, if it is. */
  stoppedBy: 'network' | 'server' | 'auth' | 'backoff' | null;
  remaps: Remap[];
}

const MAX_BACKOFF_MS = 5 * 60 * 1000;

export const backoffMs = (attempts: number) => Math.min(MAX_BACKOFF_MS, 1000 * 2 ** Math.max(0, attempts - 1));

function commandKey(c: Command): string | null {
  if (c.type === 'upsert-set') return `${c.workoutId}:${c.set.id}:${c.set.setNumber}:${c.set.dropIndex ?? 0}`;
  // Ticking and unticking the same supplement on the same day: only the last tap matters.
  if (c.type === 'mark-supplement') return `supplement:${c.supplementId}:${c.day}`;
  // Starring and unstarring the same exercise: only the last tap matters (DR-0041).
  if (c.type === 'favorite-exercise') return `favorite:${c.exerciseId}`;
  if (c.type === 'set-exercise-note') return `exercise-note:${c.exerciseId}`;
  if (c.type === 'calorie-goal') return c.type;
  return null;
}

/**
 * Commands that must keep their order between them. All workouts share one: starting one may answer with another that a
 * queued command still has to finish or cancel. A supplement, a favorite or a meal depends on nothing else.
 */
function laneOf(c: Command): string {
  if (c.type === 'mark-supplement') return `supplement:${c.supplementId}`;
  if (c.type === 'favorite-exercise') return `favorite:${c.exerciseId}`;
  if (c.type === 'set-exercise-note') return `exercise-note:${c.exerciseId}`;
  // A meal saved and then corrected or deleted with no signal must arrive in that order.
  if (c.type === 'log-meal') return `meal:${c.meal.id}`;
  if (c.type === 'edit-meal' || c.type === 'delete-meal') return `meal:${c.mealId}`;
  if (c.type === 'calorie-goal') return c.type;
  return 'workouts';
}

function retargeted(c: Command, remap: Remap): Command {
  switch (c.type) {
    case 'start-workout':
      return c.id === remap.from ? { ...c, id: remap.to } : c;
    case 'upsert-set':
      return c.workoutId === remap.from ? { ...c, workoutId: remap.to } : c;
    case 'remove-set':
    case 'finish-workout':
    case 'discard-workout':
      return c.workoutId === remap.from ? { ...c, workoutId: remap.to } : c;
    case 'mark-supplement':
    case 'favorite-exercise':
    case 'set-exercise-note':
    case 'log-meal':
    case 'edit-meal':
    case 'delete-meal':
    case 'calorie-goal':
      return c;
  }
}

export class Outbox {
  private draining = false;
  /** The queued item whose answer is awaited: the server may already have it. */
  private sending: number | null = null;
  /** Workouts the server answered with another id: a screen still open on the old one keeps logging under it. */
  private readonly remaps: Remap[] = [];
  /** Grows with every queued command: tells whether something changed while an answer was on its way. */
  changes = 0;
  private last: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly send: Sender,
    private readonly now: () => number = Date.now,
  ) {}

  /** One change to the queue at a time: each one reads it before writing. */
  private exclusive<T>(change: () => Promise<T>): Promise<T> {
    const run = this.last.then(change);
    this.last = run.catch(() => {});
    return run;
  }

  /**
   * Adds a command. An `upsert-set` for a set that already has a pending command replaces it in place
   * (only the latest values matter, and its position before a later `finish-workout` is preserved).
   */
  enqueue(command: Command): Promise<void> {
    this.changes++;
    return this.exclusive(() => this.add(this.remaps.reduce(retargeted, command)));
  }

  private async add(command: Command): Promise<void> {
    const key = commandKey(command);
    if (key) {
      const items = await this.items();
      let same: OutboxItem | undefined;
      for (const item of items.reverse()) {
        const pending = item.command;
        if (commandKey(pending) === key) {
          same = item;
          break;
        }
        if (command.type === 'upsert-set' &&
          ((pending.type === 'remove-set' && pending.workoutId === command.workoutId && pending.exerciseId === command.set.exerciseId) ||
            (pending.type === 'upsert-set' && pending.workoutId === command.workoutId && pending.set.id === command.set.id))) {
          break;
        }
      }
      if (same) {
        await idb.put('outbox', { ...same, command, attempts: 0, nextAttemptAt: 0 });
        return;
      }
    }
    await idb.add('outbox', { command, createdAt: this.now(), attempts: 0, nextAttemptAt: 0 } satisfies OutboxItem);
  }

  /**
   * Removes every queued command of a workout (its sets, its finish) because the workout is being cancelled.
   * Returns true when its `start-workout` was never tried: the server has not heard of it, so there is nothing to
   * cancel there. After a try that got no answer it may have.
   */
  dropWorkout(workoutId: string): Promise<boolean> {
    return this.exclusive(() => this.drop(workoutId));
  }

  private async drop(workoutId: string): Promise<boolean> {
    let startNeverSent = false;
    for (const i of await this.items()) {
      const c = i.command;
      const mine = c.type === 'start-workout' ? c.id === workoutId : 'workoutId' in c && c.workoutId === workoutId;
      if (!mine) continue;
      if (c.type === 'start-workout') startNeverSent = i.attempts === 0 && i.seq !== this.sending;
      await idb.delete('outbox', i.seq!);
    }
    // What the server refused goes too: trying it again only makes sense with its workout.
    for (const f of await this.failed()) if ('workoutId' in f.command && f.command.workoutId === workoutId) await idb.delete('failed', f.seq);
    return startNeverSent;
  }

  async items(): Promise<OutboxItem[]> {
    return (await idb.getAll<OutboxItem>('outbox')).sort((a, b) => a.seq! - b.seq!);
  }

  async pendingCount(): Promise<number> {
    return idb.count('outbox');
  }

  /** Ids of sets with a command still waiting; the UI keeps local values for these when merging server data. */
  async pendingSetIds(workoutId: string): Promise<Set<string>> {
    const ids = new Set<string>();
    for (const i of await this.items()) {
      if (i.command.type === 'upsert-set' && i.command.workoutId === workoutId) ids.add(i.command.set.id);
    }
    return ids;
  }

  /** True while the server has yet to hear of this workout: until then, not finding it there means nothing. */
  async hasPendingStart(workoutId: string): Promise<boolean> {
    return (await this.items()).some((i) => i.command.type === 'start-workout' && i.command.id === workoutId);
  }

  /** True while a set removal of this workout has not reached the server: its set numbers there are still the old ones. */
  async hasPendingRemoval(workoutId: string): Promise<boolean> {
    return (await this.items()).some((i) => i.command.type === 'remove-set' && i.command.workoutId === workoutId);
  }

  async failed(): Promise<FailedItem[]> {
    return (await idb.getAll<FailedItem>('failed')).sort((a, b) => a.seq - b.seq);
  }

  /** Puts a failed command back at the end of the queue. */
  async retryFailed(seq: number): Promise<void> {
    const item = await idb.get<FailedItem>('failed', seq);
    if (!item) return;
    await idb.delete('failed', seq);
    await idb.add('outbox', { command: item.command, createdAt: item.createdAt, attempts: 0, nextAttemptAt: 0 } satisfies OutboxItem);
  }

  async discardFailed(seq: number): Promise<void> {
    await idb.delete('failed', seq);
  }

  /** Used on sign-out: another account must never receive this user's commands. */
  async discardAll(): Promise<void> {
    await idb.clear('outbox');
    await idb.clear('failed');
  }

  /** Sends pending commands, in order within each lane. Only one drain runs at a time. */
  async drain(options: { force?: boolean } = {}): Promise<DrainResult> {
    const result: DrainResult = { sent: 0, failed: 0, remaining: 0, stoppedBy: null, remaps: [] };
    if (this.draining) {
      result.remaining = await this.pendingCount();
      return result;
    }
    this.draining = true;
    const waiting = new Set<string>();
    try {
      for (;;) {
        const item = (await this.items()).find((i) => !waiting.has(laneOf(i.command)));
        if (!item) break;
        if (!options.force && item.nextAttemptAt > this.now()) {
          result.stoppedBy ??= 'backoff';
          waiting.add(laneOf(item.command));
          continue;
        }
        this.sending = item.seq!;
        try {
          const outcome = await this.send(item.command);
          await this.exclusive(async () => {
            if (await this.unchanged(item)) await idb.delete('outbox', item.seq!);
            if (outcome?.remap) await this.applyRemap(outcome.remap);
          });
          result.sent++;
          if (outcome?.remap) result.remaps.push(outcome.remap);
        } catch (err) {
          if (err instanceof ApiRequestError && err.status === 401) {
            result.stoppedBy = 'auth';
            break;
          }
          const retryable =
            err instanceof NetworkError ||
            (err instanceof ApiRequestError && (err.status >= 500 || err.status === 408 || err.status === 429));
          if (retryable) {
            const attempts = item.attempts + 1;
            await this.exclusive(async () => {
              const current = await idb.get<OutboxItem>('outbox', item.seq!);
              if (current) await idb.put('outbox', { ...current, attempts, nextAttemptAt: this.now() + backoffMs(attempts) });
            });
            result.stoppedBy = err instanceof NetworkError ? 'network' : 'server';
            if (!(err instanceof ApiRequestError && err.status === 500)) break;
            waiting.add(laneOf(item.command));
            continue;
          }
          // The server rejected the command (validation, ownership, unknown workout): keep it for the user.
          const status = err instanceof ApiRequestError ? err.status : 0;
          const message = err instanceof Error ? err.message : 'Error desconocido';
          await this.exclusive(async () => {
            if (!(await this.unchanged(item))) return;
            await idb.delete('outbox', item.seq!);
            await idb.put('failed', { ...item, seq: item.seq!, error: message, status } satisfies FailedItem);
            result.failed++;
          });
        } finally {
          this.sending = null;
        }
      }
    } finally {
      this.draining = false;
    }
    result.remaining = await this.pendingCount();
    return result;
  }

  /** Whether the queue still holds this very command, not a newer one in its place. */
  private async unchanged(item: OutboxItem): Promise<boolean> {
    const current = await idb.get<OutboxItem>('outbox', item.seq!);
    return !!current && JSON.stringify(current.command) === JSON.stringify(item.command);
  }

  private async applyRemap(remap: Remap): Promise<void> {
    this.remaps.push(remap);
    for (const item of await this.items()) {
      const next = retargeted(item.command, remap);
      if (next !== item.command) await idb.put('outbox', { ...item, command: next });
    }
  }
}
