import { API_URL } from './config';
import { alreadyGone, arrived, NetworkError } from './errors';
import { failure } from './failure';
import { tokenStore } from './token';

async function send(path: string, init: RequestInit & { timeoutMs?: number }): Promise<Response> {
  const token = tokenStore.get();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { ...(init.headers ?? {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(init.timeoutMs ?? 30_000),
    });
  } catch {
    throw new NetworkError();
  }
  if (!res.ok) {
    const error = await failure(res, token);
    if (!alreadyGone(init.method, error)) throw error;
  }
  return res;
}

/** Downloads an owner-only image (an `<img>` tag cannot send the bearer token). */
export async function fetchBlob(path: string): Promise<Blob> {
  return arrived((await send(path, { method: 'GET' })).blob());
}

/** Uploads raw bytes (photos). Idempotent on the server by the id in the path. */
export async function uploadBlob(path: string, blob: Blob): Promise<void> {
  await send(path, { method: 'PUT', body: blob, headers: { 'content-type': blob.type } });
}

export async function deleteRequest(path: string): Promise<void> {
  await send(path, { method: 'DELETE' });
}
