import type { AfterNavigate, BeforeNavigate } from '$app/navigation';

interface Place {
  y: number;
  /** The link that was opened, its position among equal links, and how far from the top of the view it was. */
  link?: { selector: string; index: number; top: number };
}

const places = new Map<string, Place>();
let stop = () => {};

const linkTo = (url: URL) => `main a[href=${JSON.stringify(url.pathname + url.search)}]`;

/**
 * Remembers where each screen was when it is left. Lists here fill in after they mount, some page by page, so the
 * browser alone goes back to the top. The opened link is the anchor: rows above it may have changed height.
 */
export function rememberPlace(nav: BeforeNavigate): void {
  stop();
  if (!nav.from || !nav.to || nav.willUnload) return;
  const place: Place = { y: scrollY };
  const selector = linkTo(nav.to.url);
  const links = [...document.querySelectorAll(selector)];
  const index = links.findIndex((a) => {
    const r = a.getBoundingClientRect();
    return r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  });
  if (index >= 0) place.link = { selector, index, top: links[index]!.getBoundingClientRect().top };
  places.set(nav.from.url.href, place);
}

const GIVE_UP_MS = 3000;
/** Frames in a row without a correction before the screen counts as settled. */
const SETTLED = 20;
const INPUTS = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const;

/** Going back returns to that place while the list fills in; the first touch, wheel or key hands control over. */
export function returnToPlace(nav: AfterNavigate): void {
  const place = nav.type === 'popstate' && nav.to ? places.get(nav.to.url.href) : undefined;
  if (place) hold(place);
}

/** The same screen is about to be built again: stays where it is while it fills in. */
export const stayInPlace = (): void => hold({ y: scrollY });

function hold(place: Place): void {
  stop();
  if (!place.y && !place.link) return;
  let raf = 0;
  let steady = 0;
  const until = performance.now() + GIVE_UP_MS;
  stop = () => {
    cancelAnimationFrame(raf);
    for (const type of INPUTS) removeEventListener(type, stop);
    stop = () => {};
  };
  for (const type of INPUTS) addEventListener(type, stop, { passive: true });
  const step = () => {
    const link = place.link && document.querySelectorAll(place.link.selector)[place.link.index];
    const target = link ? scrollY + link.getBoundingClientRect().top - place.link!.top : place.y;
    const there = Math.abs(target - scrollY) <= 1;
    if (!there) scrollTo({ top: target, behavior: 'instant' });
    // Without its link the list is still loading: being at the end of it asks for the next page.
    steady = there && (link || !place.link) ? steady + 1 : 0;
    if (steady >= SETTLED || performance.now() > until) stop();
    else raf = requestAnimationFrame(step);
  };
  step();
}

type History = { currentEntry: { index: number } | null; entries(): { url: string | null }[] };

/** The address before this one in the history, when it belongs to the app. */
function previousUrl(): string | null {
  const nav = (globalThis as { navigation?: History }).navigation;
  const index = nav?.currentEntry?.index;
  return (nav && index && nav.entries()[index - 1]?.url) || null;
}

/** Whether there is a screen of the app to go back to: not after opening a link from outside. */
export const cameFromApp = (): boolean => previousUrl() !== null;

/** Whether the entry before this one in the history is `href`: then "back" is a real step back, not one more screen. */
export function cameFrom(href: string): boolean {
  const url = previousUrl();
  if (!url) return false;
  const previous = new URL(url);
  const target = new URL(href, location.href);
  return previous.origin === target.origin && previous.pathname === target.pathname && (!target.search || previous.search === target.search);
}
