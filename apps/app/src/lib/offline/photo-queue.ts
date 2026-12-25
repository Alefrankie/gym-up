import { uploadBlob } from '#lib/api/binary';
import { ApiRequestError, NetworkError } from '#lib/api/errors';
import { tokenStore } from '#lib/api/token';
import { invalidateCache } from './cache';
import { kv } from './idb';

/**
 * Progress photos taken but not on the server yet. They stay on this phone until they arrive, so one taken with no
 * signal is not lost by leaving the screen. Apart from the outbox on purpose: a slow upload must never hold back a set.
 */
export interface WaitingPhoto {
  /** Stays with the photo: sending it again never stores it twice. */
  id: string;
  blob: Blob;
  takenAt: number;
  addedAt: number;
}

const PREFIX = 'photo:';
/** Photos the phone had no room to keep: they last while the app is open. */
const unsaved = new Map<string, WaitingPhoto>();

export async function waitingPhotos(): Promise<WaitingPhoto[]> {
  let saved: (WaitingPhoto | undefined)[] = [];
  try {
    saved = await Promise.all((await kv.keys(PREFIX)).map((k) => kv.get<WaitingPhoto>(k)));
  } catch {
    // No storage on this phone (private mode): only the ones in memory.
  }
  return [...saved.filter((p) => p !== undefined), ...unsaved.values()].sort((a, b) => a.addedAt - b.addedAt);
}

export async function keepPhoto(blob: Blob, takenAt: number): Promise<void> {
  const photo: WaitingPhoto = { id: crypto.randomUUID(), blob, takenAt, addedAt: Date.now() };
  try {
    await kv.set(PREFIX + photo.id, photo);
  } catch {
    unsaved.set(photo.id, photo);
  }
}

export async function dropPhoto(id: string): Promise<void> {
  unsaved.delete(id);
  await kv.delete(PREFIX + id).catch(() => {});
}

/** On sign-out: another account must never receive them. */
export async function clearWaitingPhotos(): Promise<void> {
  for (const p of await waitingPhotos()) await dropPhoto(p.id);
}

export interface PhotosSent {
  sent: number;
  /** Photos the server does not want, with its reason. They stay until someone has been told. */
  refused: { photo: WaitingPhoto; error: unknown }[];
}

/** A lost connection, a server hiccup or a session to renew: the same photo can still go through. */
const mayStillPass = (e: unknown) =>
  e instanceof NetworkError || (e instanceof ApiRequestError && (e.status === 401 || e.status === 408 || e.status === 429 || e.status >= 500));

let running: Promise<PhotosSent> | null = null;

/** Sends what is waiting, oldest first; a second call while it runs gets the same answer. */
export function sendWaitingPhotos(): Promise<PhotosSent> {
  running ??= send().finally(() => (running = null));
  return running;
}

async function send(): Promise<PhotosSent> {
  const result: PhotosSent = { sent: 0, refused: [] };
  const token = tokenStore.get();
  if (!token) return result;
  for (const photo of await waitingPhotos()) {
    // Signed out, or another person signed in, while the last one was on its way.
    if (tokenStore.get() !== token) break;
    try {
      await uploadBlob(`/photos/${photo.id}?takenAt=${photo.takenAt}`, photo.blob);
      await dropPhoto(photo.id);
      result.sent++;
    } catch (error) {
      if (mayStillPass(error)) break;
      result.refused.push({ photo, error });
    }
  }
  if (result.sent) await invalidateCache(['/photos']);
  return result;
}

/** Tries again by itself: when the app opens, when it comes back to the front and when the signal returns. */
export function startPhotoQueue(): () => void {
  const go = () => {
    if (document.visibilityState === 'visible') void sendWaitingPhotos().catch(() => {});
  };
  go();
  window.addEventListener('online', go);
  document.addEventListener('visibilitychange', go);
  return () => {
    window.removeEventListener('online', go);
    document.removeEventListener('visibilitychange', go);
  };
}
