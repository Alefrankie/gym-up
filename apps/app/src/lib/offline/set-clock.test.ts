import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const notify = vi.hoisted(() => ({ vibrateRestEnd: vi.fn() }));
const rest = vi.hoisted(() => ({ restTimer: { skip: vi.fn() } }));
vi.mock('#lib/notify', () => notify);
vi.mock('./rest.svelte', () => rest);
const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});

const open = async () => {
  vi.resetModules();
  return (await import('./set-clock.svelte')).setClock;
};

// The first import compiles the module, which on a busy machine can take longer than a test may.
beforeAll(async () => void (await open()), 30_000);
beforeEach(() => {
  store.clear();
  vi.clearAllMocks();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe('set clock', () => {
  it('ends the rest, counts past the target and buzzes once there', async () => {
    const c = await open();
    c.start('row-1', 30);
    expect(rest.restTimer.skip).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(29_000);
    expect(notify.vibrateRestEnd).not.toHaveBeenCalled();
    vi.advanceTimersByTime(13_000);
    expect(notify.vibrateRestEnd).toHaveBeenCalledOnce();
    expect(c.label).toBe('0:42');
    expect(c.progress).toBe(1);
    expect(c.stop()).toBe(42);
    expect(c.row).toBeNull();
    expect(store.size).toBe(0);
  });

  it('goes on after a reload', async () => {
    (await open()).start('row-1', 60);
    vi.advanceTimersByTime(20_000);
    const again = await open();
    expect(again.row).toBe('row-1');
    expect(again.stop()).toBe(20);
  });

  it('forgets a clock left running for longer than a set can last', async () => {
    (await open()).start('row-1', 60);
    vi.setSystemTime(Date.now() + 15_000_000);
    expect((await open()).row).toBeNull();
  });

  it('saves at least a second', async () => {
    const c = await open();
    c.start('row-1', 60);
    expect(c.stop()).toBe(1);
  });
});
