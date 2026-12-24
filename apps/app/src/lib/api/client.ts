import type { z } from 'zod';
import { timeZone } from '#lib/dates';
import { API_URL } from './config';
import { NetworkError } from './errors';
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

/**
 * Typed fetch wrapper: bearer token, JSON in/out, response validated with the
 * contracts package. A 401 to the stored token forgets it and sends the UI back to login.
 */
export async function api<T = void>(path: string, options: RequestOptions<T> = {}): Promise<T> {
  const token = options.token ?? tokenStore.get();
  // The server decides "today" on this person's calendar (DR-0046).
  const zone = timeZone();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
      headers: {
        ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(zone ? { 'x-time-zone': zone } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
    });
  } catch {
    throw new NetworkError();
  }

  if (!res.ok) throw await failure(res, token);

  if (res.status === 204 || !options.schema) return undefined as T;
  return options.schema.parse(await res.json());
}
