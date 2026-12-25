import { beforeEach, describe, expect, it, vi } from 'vitest';

const { store, api, goto, token, expire } = vi.hoisted(() => ({
  expire: { run: () => {} },
  store: new Map<string, unknown>(),
  api: vi.fn(),
  goto: vi.fn(async () => {}),
  token: { value: 'one' as string | null },
}));
vi.mock('$app/navigation', () => ({ goto }));
vi.mock('#lib/confirm.svelte', () => ({ askConfirm: vi.fn() }));
vi.mock('#lib/i18n', () => ({ t: (k: string) => k, tn: (k: string) => k }));
vi.mock('#lib/offline/sync.svelte', () => ({ sync: { pending: 0, kick: vi.fn(), refresh: vi.fn(), outbox: { discardAll: vi.fn() } } }));
vi.mock('#lib/offline/workout-session', () => ({ clearAllSessions: vi.fn() }));
vi.mock('#lib/offline/cache', () => ({ clearCache: vi.fn() }));
vi.mock('#lib/offline/photo-queue', () => ({ clearWaitingPhotos: vi.fn(), sendWaitingPhotos: async () => ({ sent: 0, refused: [] }), waitingPhotos: async () => [] }));
vi.mock('#lib/offline/recipe-draft', () => ({ clearRecipeDrafts: vi.fn() }));
vi.mock('#lib/offline/idb', () => ({ kv: { get: async (k: string) => store.get(k), set: async (k: string, v: unknown) => void store.set(k, v) } }));
vi.mock('#lib/api/token', () => ({ onSessionExpired: (l: () => void) => (expire.run = l), tokenStore: { get: () => token.value, set: (t: string) => (token.value = t), clear: () => (token.value = null) } }));
vi.mock('#lib/api/client', async () => ({ ...(await import('#lib/api/errors')), api }));
// The profile's shape is the contract's own business.
vi.mock('@gym-up/contracts', () => ({ userSchema: { safeParse: (d: unknown) => (d ? { success: true, data: d } : { success: false }) } }));

const KEY = 'cache:/auth/me';
const settle = () => new Promise((r) => setTimeout(r));

describe('session.require', () => {
  let session: typeof import('./session.svelte').session;
  let errors: typeof import('#lib/api/client');
  beforeEach(async () => {
    vi.resetModules();
    store.clear();
    api.mockReset();
    goto.mockClear();
    token.value = 'one';
    errors = await import('#lib/api/client');
    ({ session } = await import('./session.svelte'));
  });

  it('opens with the saved profile without waiting for the server, then brings it up to date', async () => {
    store.set(KEY, { data: { id: 'u', name: 'Old' } });
    let answer!: (u: unknown) => void;
    api.mockReturnValue(new Promise((r) => (answer = r)));
    expect(await session.require()).toMatchObject({ name: 'Old' });
    answer({ id: 'u', name: 'New' });
    await settle();
    expect(session.user).toMatchObject({ name: 'New' });
    expect(store.get(KEY)).toMatchObject({ data: { name: 'New' } });
  });

  it('a late answer never undoes a change made meanwhile', async () => {
    store.set(KEY, { data: { id: 'u', name: 'Old' } });
    let answer!: (u: unknown) => void;
    api.mockReturnValue(new Promise((r) => (answer = r)));
    await session.require();
    await session.set({ id: 'u', name: 'Edited' } as never);
    answer({ id: 'u', name: 'Old' });
    await settle();
    expect(session.user).toMatchObject({ name: 'Edited' });
    expect(store.get(KEY)).toMatchObject({ data: { name: 'Edited' } });
  });

  it('a late answer for another session is dropped', async () => {
    store.set(KEY, { data: { id: 'u', name: 'Old' } });
    let answer!: (u: unknown) => void;
    api.mockReturnValue(new Promise((r) => (answer = r)));
    await session.require();
    token.value = 'two';
    answer({ id: 'u', name: 'New' });
    await settle();
    expect(session.user).toMatchObject({ name: 'Old' });
  });

  it('keeps the saved profile with no signal', async () => {
    store.set(KEY, { data: { id: 'u', name: 'Old' } });
    api.mockRejectedValue(new errors.NetworkError());
    expect(await session.require()).toMatchObject({ name: 'Old' });
    await settle();
    expect(goto).not.toHaveBeenCalled();
  });

  it('with nothing saved it asks the server, and a rejected token goes to login', async () => {
    api.mockResolvedValueOnce({ id: 'u', name: 'First' });
    expect(await session.require()).toMatchObject({ name: 'First' });
    session.user = undefined;
    store.clear();
    api.mockRejectedValueOnce(new errors.ApiRequestError(401, 'expired'));
    expect(await session.require()).toBeNull();
    expect(goto).toHaveBeenCalledWith('/login', { replace: true });
  });

  it('remembers the screen of an ended session for the same person only', async () => {
    vi.stubGlobal('location', { pathname: '/workout/w1', search: '' });
    store.set(KEY, { data: { id: 'u' } });
    expire.run();
    expect(session.endedAt).toBe('/workout/w1');
    await session.start('two', { id: 'u' } as never);
    expect(session.endedAt).toBe('/workout/w1');
    await session.start('three', { id: 'other' } as never);
    expect(session.endedAt).toBeNull();
    vi.unstubAllGlobals();
  });
});
