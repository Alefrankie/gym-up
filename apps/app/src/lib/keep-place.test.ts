import { afterEach, describe, expect, it, vi } from 'vitest';
import { cameFrom, cameFromApp } from './keep-place';

/** The browser history as a list of addresses, with the last one open. */
const history = (...paths: string[]) => {
  vi.stubGlobal('location', { href: 'https://app.test' + paths.at(-1) });
  vi.stubGlobal('navigation', { currentEntry: { index: paths.length - 1 }, entries: () => paths.map((p) => ({ url: 'https://app.test' + p })) });
};

describe('cameFrom', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is true when the previous screen is the parent, whatever its query', () => {
    history('/programs', '/library?q=press', '/library/1');
    expect(cameFrom('/library')).toBe(true);
  });

  it('is false when the person came from elsewhere, or opened the screen directly', () => {
    history('/library', '/workout/1', '/library/1');
    expect(cameFrom('/library')).toBe(false);
    history('/library/1');
    expect(cameFrom('/library')).toBe(false);
  });

  it('a parent with a tab in its address needs that same tab', () => {
    history('/nutrition?tab=hoy', '/nutrition/recipes/1');
    expect(cameFrom('/nutrition?tab=recetas')).toBe(false);
  });

  it('is false where the browser cannot tell', () => {
    vi.stubGlobal('navigation', undefined);
    expect(cameFrom('/library')).toBe(false);
  });
});

it('knows when there is no screen of the app to go back to', () => {
  history('/progress/1');
  expect(cameFromApp()).toBe(false);
  history('/workout/1', '/progress/1');
  expect(cameFromApp()).toBe(true);
  vi.unstubAllGlobals();
  expect(cameFromApp()).toBe(false);
});
