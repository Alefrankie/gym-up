/** How far outside the view something is drawn, so it is ready when it scrolls in. */
const MARGIN = '600px 0px';

const waiting = new Map<Element, () => void>();
let observer: IntersectionObserver | undefined;

function watcher(): IntersectionObserver {
  return (observer ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const near = waiting.get(e.target);
        forget(e.target);
        near?.();
      }
    },
    // `scrollMargin` gives lists that scroll inside a sheet the same head start; older browsers ignore it.
    { rootMargin: MARGIN, scrollMargin: MARGIN } as IntersectionObserverInit,
  ));
}

function forget(el: Element) {
  waiting.delete(el);
  observer?.unobserve(el);
}

/**
 * Calls `near` once, when the element is about to come into view. One observer serves every element, so hundreds of
 * rows cost one callback. Returns the cleanup, ready to be returned from an attachment.
 */
export function whenNear(el: Element, near: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    near();
    return () => {};
  }
  waiting.set(el, near);
  watcher().observe(el);
  return () => forget(el);
}
