import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const api = vi.hoisted(() => vi.fn());
vi.mock('../api/client', () => ({ api }));
vi.mock('./idb', () => ({ kv: { get: async () => undefined, set: async () => {}, delete: async () => {}, keys: async () => [] } }));

import { afterRead, cachedGet } from './cache';

describe('afterRead', () => {
  beforeEach(() => api.mockReset());

  it('answers at once when nobody is reading that path', async () => {
    expect(await afterRead('/workouts/today')).toBe(false);
  });

  it('waits for the read another screen started', async () => {
    let answer!: (v: string) => void;
    api.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const read = cachedGet('/workouts/today', z.string());
    let waited = false;
    const wait = afterRead('/workouts/today').then((v) => ((waited = true), v));
    await Promise.resolve();
    expect(waited).toBe(false);
    answer('ok');
    expect(await wait).toBe(true);
    await read;
    expect(await afterRead('/workouts/today')).toBe(false);
  });

  it('does not fail when that read fails', async () => {
    api.mockReturnValueOnce(Promise.reject(new Error('no')));
    const read = cachedGet('/workouts/today', z.string());
    expect(await afterRead('/workouts/today')).toBe(true);
    await expect(read).rejects.toThrow('no');
  });
});
