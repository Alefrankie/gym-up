import 'fake-indexeddb/auto';
import { expect, it, vi } from 'vitest';

const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('../api/client', async () => ({ ...(await import('../api/errors')), api }));
import { NetworkError } from '../api/errors';
import { sync } from './sync.svelte';

it('a signal that returns during an attempt sends what that attempt could not', async () => {
  let lose = () => {};
  api.mockImplementationOnce(() => new Promise((_, no) => (lose = () => no(new NetworkError()))));
  api.mockResolvedValue({});
  await sync.enqueue({ type: 'favorite-exercise', exerciseId: 'press', favorite: true });
  await vi.waitFor(() => expect(api).toHaveBeenCalledTimes(1));
  await sync.kick(true);
  lose();
  await vi.waitFor(() => expect(sync.pending).toBe(0), 800);
  expect(api).toHaveBeenCalledTimes(2);
  expect(sync.waiting).toBe(false);
});
