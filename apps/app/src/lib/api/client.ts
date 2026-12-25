import type { z } from 'zod';
import { timeZone } from '#lib/dates';
import { API_URL } from './config';
import { alreadyGone, arrived, NetworkError } from './errors';
import { failure } from './failure';
import { tokenStore } from './token';

export { ApiRequestError, NetworkError } from './errors';

interface RequestOptions<T> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** zod schema of the response; the response is validated against the shared contract. */
  schema?: z.ZodType<T>;
  /** Gym signal is often bad: fail fast instead of hanging. Defaults to 10 s. */
  timeoutMs?: number;
  /** Sends this token instead of the stored one (closing a session that was never stored). */
  token?: string;
}

/** A moment for a server that stumbled, before the one extra try a read gets. */
const RETRY_AFTER_MS = 700;

/**
 * Typed fetch wrapper: bearer token, JSON in/out, response validated with the
 * contracts package. A read the server fails to answer (5xx) is asked once more: many cards have
 * nothing to show without it and nowhere to say so. Writes are never repeated here.
 * A 401 to the stored token forgets it and sends the UI back to login.
 */
export async function api<T = void>(path: string, options: RequestOptions<T> = {}): Promise<T> {
  const token = options.token ?? tokenStore.get();
  // The server decides "today" on this person's calendar (DR-0046).
  const zone = timeZone();
  const method = options.method ?? (options.body === undefined ? 'GET' : 'POST');
  const send = () =>
    fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(zone ? { 'x-time-zone': zone } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
    });
  let res: Response;
  try {
    res = await send();
    if (res.status >= 500 && method === 'GET') {
      await new Promise((done) => setTimeout(done, RETRY_AFTER_MS));
      res = await send();
    }
  } catch {
    throw new NetworkError();
  }

  if (!res.ok) {
    const error = await failure(res, token);
    if (alreadyGone(method, error)) return undefined as T;
    throw error;
  }

  if (res.status === 204 || !options.schema) return undefined as T;
  return options.schema.parse(await arrived(res.json()));
}
