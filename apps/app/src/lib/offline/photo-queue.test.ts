import { beforeEach, describe, expect, it, vi } from 'vitest';

const { store, upload, token, invalidate, room } = vi.hoisted(() => ({
  store: new Map<string, unknown>(),
  upload: vi.fn(),
  invalidate: vi.fn(),
  token: { value: 'one' as string | null },
  room: { left: true },
}));
vi.mock('#lib/api/binary', () => ({ uploadBlob: upload }));
vi.mock('#lib/api/token', () => ({ tokenStore: { get: () => token.value } }));
vi.mock('./cache', () => ({ invalidateCache: invalidate }));
vi.mock('./idb', () => ({
  kv: {
    keys: async (p: string) => [...store.keys()].filter((k) => k.startsWith(p)),
    get: async (k: string) => store.get(k),
    set: async (k: string, v: unknown) => {
      if (!room.left) throw new Error('QuotaExceededError');
      store.set(k, v);
    },
    delete: async (k: string) => void store.delete(k),
  },
}));

import { ApiRequestError, NetworkError } from '#lib/api/errors';
import { clearWaitingPhotos, keepPhoto, sendWaitingPhotos, waitingPhotos } from './photo-queue';

const photo = (name: string) => new Blob([name], { type: 'image/jpeg' });
const refusal = (status: number) => Object.assign(Object.create(ApiRequestError.prototype), { status, message: 'no' });

describe('photos waiting for the server', () => {
  beforeEach(async () => {
    room.left = true;
    await clearWaitingPhotos();
    store.clear();
    upload.mockReset();
    invalidate.mockReset();
    token.value = 'one';
  });

  it('keeps a photo taken with no signal, and sends it later under the same id', async () => {
    await keepPhoto(photo('a'), 5);
    upload.mockRejectedValueOnce(new NetworkError());
    expect((await sendWaitingPhotos()).sent).toBe(0);
    expect(store.size).toBe(1);
    expect((await sendWaitingPhotos()).sent).toBe(1);
    expect(upload.mock.calls[0]![0]).toBe(upload.mock.calls[1]![0]);
    expect(store.size).toBe(0);
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it('sends once when asked twice at the same time', async () => {
    await keepPhoto(photo('a'), 5);
    await Promise.all([sendWaitingPhotos(), sendWaitingPhotos()]);
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('keeps a refused photo until someone is told, and goes on with the rest', async () => {
    await keepPhoto(photo('a'), 1);
    await keepPhoto(photo('b'), 2);
    upload.mockRejectedValueOnce(refusal(413));
    const r = await sendWaitingPhotos();
    expect([r.sent, r.refused.length, (await waitingPhotos()).length]).toEqual([1, 1, 1]);
  });

  it('waits while the server is down or the session has ended', async () => {
    await keepPhoto(photo('a'), 1);
    for (const status of [401, 429, 500, 503]) {
      upload.mockRejectedValueOnce(refusal(status));
      expect((await sendWaitingPhotos()).refused).toEqual([]);
    }
    expect(await waitingPhotos()).toHaveLength(1);
  });

  it('never sends the photos of one person as another', async () => {
    await keepPhoto(photo('a'), 1);
    await keepPhoto(photo('b'), 2);
    upload.mockImplementationOnce(async () => void (token.value = 'two'));
    await sendWaitingPhotos();
    expect(upload).toHaveBeenCalledTimes(1);
    token.value = null;
    await sendWaitingPhotos();
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('still holds a photo when the phone has no room left', async () => {
    room.left = false;
    await keepPhoto(photo('a'), 1);
    expect(await waitingPhotos()).toHaveLength(1);
    expect((await sendWaitingPhotos()).sent).toBe(1);
    expect(await waitingPhotos()).toHaveLength(0);
  });
});
