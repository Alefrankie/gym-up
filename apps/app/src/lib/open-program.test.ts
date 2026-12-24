import { beforeEach, expect, it, vi } from 'vitest';

const { answers } = vi.hoisted(() => ({ answers: { cached: null as unknown, server: null as unknown } }));
vi.mock('#lib/offline/cache', () => ({
  cachedGet: async (_path: string, _schema: unknown, opts: { onCached: (c: unknown) => void }) => {
    if (answers.cached) opts.onCached({ data: answers.cached });
    return { data: answers.server, stale: false, fetchedAt: 0 };
  },
}));
const { openProgram } = await import('./open-program');

const show = vi.fn();
beforeEach(() => show.mockClear());

it('does not paint again over edits when the server has the same program', async () => {
  answers.cached = { id: 'p', name: 'A' };
  answers.server = { id: 'p', name: 'A' };
  expect((await openProgram('p', show, () => true)).lost).toBe(false);
  expect(show).toHaveBeenCalledTimes(1);
});

it('shows a program changed elsewhere, and says when that replaced unsaved changes', async () => {
  answers.cached = { id: 'p', name: 'A' };
  answers.server = { id: 'p', name: 'B' };
  expect((await openProgram('p', show, () => true)).lost).toBe(true);
  expect(show).toHaveBeenLastCalledWith({ id: 'p', name: 'B' });
  expect((await openProgram('p', show, () => false)).lost).toBe(false);
});

it('with no saved copy it shows the answer', async () => {
  answers.cached = null;
  answers.server = { id: 'p', name: 'B' };
  await openProgram('p', show, () => false);
  expect(show).toHaveBeenCalledTimes(1);
});
