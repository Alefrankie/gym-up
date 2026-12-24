import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Entry = { target: Element; isIntersecting: boolean };

describe('whenNear', () => {
  let fire: (entries: Entry[]) => void;
  let made = 0;
  const watched = new Set<Element>();
  const node = () => ({}) as Element;

  beforeEach(() => {
    made = 0;
    watched.clear();
    vi.resetModules();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: Entry[]) => void) {
          made++;
          fire = cb;
        }
        observe(el: Element) {
          watched.add(el);
        }
        unobserve(el: Element) {
          watched.delete(el);
        }
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('calls once, on coming near, and stops watching', async () => {
    const { whenNear } = await import('./near');
    const el = node();
    const near = vi.fn();
    whenNear(el, near);
    fire([{ target: el, isIntersecting: false }]);
    expect(near).not.toHaveBeenCalled();
    fire([{ target: el, isIntersecting: true }]);
    fire([{ target: el, isIntersecting: true }]);
    expect(near).toHaveBeenCalledTimes(1);
    expect(watched.size).toBe(0);
  });

  it('shares one observer, and a removed element is never called', async () => {
    const { whenNear } = await import('./near');
    const [a, b] = [node(), node()];
    const [nearA, nearB] = [vi.fn(), vi.fn()];
    const stop = whenNear(a, nearA);
    whenNear(b, nearB);
    stop();
    fire([{ target: a, isIntersecting: true }, { target: b, isIntersecting: true }]);
    expect(made).toBe(1);
    expect(nearA).not.toHaveBeenCalled();
    expect(nearB).toHaveBeenCalledTimes(1);
  });

  it('draws at once where the browser cannot watch', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { whenNear } = await import('./near');
    const near = vi.fn();
    whenNear(node(), near);
    expect(near).toHaveBeenCalledTimes(1);
  });
});
