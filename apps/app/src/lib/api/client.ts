import type { z } from 'zod';
import { apiErrorSchema } from '@gym-up/contracts';
import { timeZone } from '#lib/dates';
import { t } from '#lib/i18n';
import { API_URL } from './config';
import { ApiRequestError, NetworkError } from './errors';
import { rejectToken, tokenStore } from './token';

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

  if (!res.ok) {
    let message = res.statusText;
    let code: string | undefined;
    let field: string | undefined;
    try {
      const parsed = apiErrorSchema.safeParse(await res.json());
      if (parsed.success) ({ message, code, field } = parsed.data);
    } catch {
      /* non-JSON error body */
    }
    // A wrong password is also a 401, but it says nothing about the stored session.
    if (res.status === 401 && code !== 'InvalidCredentialsError') rejectToken(token);
    // The server's own words for a crash are English and technical ("Internal Server Error").
    if (res.status >= 500) message = t('auth.error.server');
    if (res.status === 429) message = t('auth.error.tooMany');
    throw new ApiRequestError(res.status, message, code, field);
  }

  if (res.status === 204 || !options.schema) return undefined as T;
  return options.schema.parse(await res.json());
}
