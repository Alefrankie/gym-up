import { exerciseNoteSchema } from '@gym-up/contracts';
import { cachedGet, updateCached } from './offline/cache';
import { kv } from './offline/idb';
import { sync } from './offline/sync.svelte';

const notePath = (exerciseId: string) => `/exercises/${encodeURIComponent(exerciseId)}/note`;

/** Loads the caller's private pinned note for an exercise (cached first, refreshed when online). */
export async function loadExerciseNote(
  exerciseId: string,
  onCached?: (note: string | null) => void,
): Promise<string | null> {
  const res = await cachedGet(notePath(exerciseId), exerciseNoteSchema, {
    onCached: onCached ? (hit) => onCached(hit.data.note) : undefined,
  });
  return res.data.note;
}

/** Saves (or clears when blank) the caller's private note locally right away and queues sync to the server. */
export async function saveExerciseNote(exerciseId: string, raw: string): Promise<string | null> {
  const trimmed = raw.trim().slice(0, 300);
  const value = trimmed || null;
  const path = notePath(exerciseId);
  await updateCached(path, () => ({ note: value }));
  await kv.set(`cache:${path}`, { data: { note: value }, at: Date.now() });
  await sync.enqueue({ type: 'set-exercise-note', exerciseId, note: trimmed });
  return value;
}
