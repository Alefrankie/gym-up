import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { deleteRequest, fetchBlob } from './binary';
import { api, ApiRequestError, NetworkError } from './client';
import { t } from '#lib/i18n';
import { onSessionExpired, tokenStore } from './token';

const store = new Map<string, string>();
const localStorageShim = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

function reply(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
}

let expired = 0;
let unsubscribe: () => void;

beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', localStorageShim);
  expired = 0;
  unsubscribe = onSessionExpired(() => expired++);
});

afterEach(() => {
  unsubscribe();
  vi.unstubAllGlobals();
});

describe('api() on 401', () => {
  it('forgets a rejected stored token and tells the session', async () => {
    tokenStore.set('old');
    vi.stubGlobal('fetch', reply(401, { statusCode: 401, message: 'Invalid or expired session' }));
    await expect(api('/auth/me')).rejects.toBeInstanceOf(ApiRequestError);
    expect(tokenStore.get()).toBeNull();
    expect(expired).toBe(1);
  });

  it('keeps the session on a wrong password', async () => {
    tokenStore.set('valid');
    vi.stubGlobal('fetch', reply(401, { statusCode: 401, message: 'Invalid email or password', code: 'InvalidCredentialsError' }));
    const error = await api('/auth/login', { body: {} }).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 401, code: 'InvalidCredentialsError' });
    expect(tokenStore.get()).toBe('valid');
    expect(expired).toBe(0);
  });

  it('ignores a late 401 for a token that was already replaced by a new login', async () => {
    tokenStore.set('old');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        tokenStore.set('new'); // the person logged in again while this request was in flight
        return new Response(JSON.stringify({ statusCode: 401, message: 'Invalid or expired session' }), { status: 401 });
      }),
    );
    await expect(api('/workouts/today')).rejects.toBeInstanceOf(ApiRequestError);
    expect(tokenStore.get()).toBe('new');
    expect(expired).toBe(0);
  });

  it('never passes on the server’s own words for a crash', async () => {
    vi.stubGlobal('fetch', reply(500, { statusCode: 500, message: 'Internal server error' }));
    const error = await api('/programs').catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 500, message: t('auth.error.server') });
  });

  it('passes the error code and field through', async () => {
    vi.stubGlobal('fetch', reply(400, { statusCode: 400, message: 'email: Invalid email', code: 'ValidationError', field: 'email' }));
    const error = await api('/auth/register', { body: {} }).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 400, code: 'ValidationError', field: 'email' });
  });
});

describe('api() when the server stumbles', () => {
  const answers = (...statuses: number[]) => vi.fn(async () => new Response(JSON.stringify({ ok: true, message: 'x' }), { status: statuses.shift()!, headers: { 'content-type': 'application/json' } }));

  it('asks a read once more, and gives up after that', async () => {
    const once = answers(500, 200);
    vi.stubGlobal('fetch', once);
    await expect(api('/progress/records')).resolves.toBeUndefined();
    expect(once).toHaveBeenCalledTimes(2);

    const always = answers(503, 503, 200);
    vi.stubGlobal('fetch', always);
    await expect(api('/progress/records')).rejects.toMatchObject({ status: 503 });
    expect(always).toHaveBeenCalledTimes(2);
  });

  it('never repeats a write, nor a read that was refused', async () => {
    const write = answers(500, 200);
    vi.stubGlobal('fetch', write);
    await expect(api('/workouts', { body: {} })).rejects.toBeInstanceOf(ApiRequestError);
    expect(write).toHaveBeenCalledTimes(1);

    const refused = answers(404, 200);
    vi.stubGlobal('fetch', refused);
    await expect(api('/workouts/x')).rejects.toMatchObject({ status: 404 });
    expect(refused).toHaveBeenCalledTimes(1);
  });
});

describe('deleting what is already gone', () => {
  const gone = (body: object) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status: 404 })));

  it('counts as done when the API names the missing thing, whichever way it is sent', async () => {
    gone({ statusCode: 404, message: 'Supplement not found', code: 'SupplementNotFoundError' });
    await expect(api('/supplements/x', { method: 'DELETE' })).resolves.toBeUndefined();
    await expect(deleteRequest('/photos/x')).resolves.toBeUndefined();
    await expect(api('/supplements/x')).rejects.toMatchObject({ status: 404 });
  });

  it('still fails for an address that does not exist', async () => {
    gone({ statusCode: 404, message: 'Cannot DELETE /suplements/x' });
    await expect(api('/suplements/x', { method: 'DELETE' })).rejects.toMatchObject({ status: 404 });
  });
});

describe('an answer that does not arrive whole', () => {
  const cut = () =>
    vi.fn(async () => {
      let sent = false;
      const body = new ReadableStream({
        pull(c) {
          if (sent) return c.error(new DOMException('signal timed out', 'TimeoutError'));
          sent = true;
          c.enqueue(new TextEncoder().encode('{"id":'));
        },
      });
      return new Response(body, { status: 200 });
    });

  it('is a lost connection, so the saved copy shows and a queued change is sent again', async () => {
    vi.stubGlobal('fetch', cut());
    await expect(api('/workouts', { body: {}, schema: z.object({ id: z.string() }) })).rejects.toBeInstanceOf(NetworkError);
    await expect(fetchBlob('/photos/1')).rejects.toBeInstanceOf(NetworkError);
  });

  it('is the same when a page answers instead of the server', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>Accept the terms</html>', { status: 200 })));
    await expect(api('/programs', { schema: z.object({}) })).rejects.toBeInstanceOf(NetworkError);
  });
});
