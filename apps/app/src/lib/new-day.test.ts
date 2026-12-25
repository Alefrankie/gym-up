import { describe, expect, it } from 'vitest';
import { isStale } from './new-day';

const left = { route: '/dashboard', builtOn: '2026-12-24', visible: true, busy: false };

describe('a screen left for a while', () => {
  const back = { ...left, awayMs: 10 * 60_000 };
  it('asks for its data again on the same day', () => {
    for (const route of ['/dashboard', '/community']) expect(isStale({ ...back, route }, '2026-12-24')).toBe(true);
    expect(isStale({ ...back, awayMs: 60_000 }, '2026-12-24')).toBe(false);
    expect(isStale({ ...back, busy: true }, '2026-12-24')).toBe(false);
    expect(isStale({ ...back, route: '/settings' }, '2026-12-24')).toBe(false);
  });
});

describe('a screen left open overnight', () => {
  it('is built again on the next day, not on the same one', () => {
    expect(isStale(left, '2026-12-25')).toBe(true);
    expect(isStale(left, '2026-12-24')).toBe(false);
  });

  it('waits while the app is hidden or the person is in the middle of something', () => {
    expect(isStale({ ...left, visible: false }, '2026-12-25')).toBe(false);
    expect(isStale({ ...left, busy: true }, '2026-12-25')).toBe(false);
  });

  it('leaves a workout under way and the forms alone', () => {
    for (const route of ['/workout/[id]', '/workout/[id]/[exercise]', '/nutrition/recipes/new', null]) {
      expect(isStale({ ...left, route }, '2026-12-25')).toBe(false);
    }
  });
});
