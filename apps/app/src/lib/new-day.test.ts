import { describe, expect, it } from 'vitest';
import { isStale } from './new-day';

const left = { route: '/dashboard', builtOn: '2026-12-24', visible: true, busy: false };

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
