import { localDay } from '#lib/dates';

/** Screens that say what today is or has: left open overnight, they would show, and save, yesterday. */
const DAY_SCREENS = new Set(['/dashboard', '/progress', '/supplements', '/nutrition']);
/** Screens whose numbers change elsewhere, on another device or by other people: after a while away they are old. */
const LIVE_SCREENS = new Set([...DAY_SCREENS, '/community']);
const AWAY_MS = 10 * 60_000;

/** Whether the screen must be built again: it is of another day, or was left for a while, and nobody is in the middle of something. */
export function isStale(screen: { route: string | null | undefined; builtOn: string; visible: boolean; busy: boolean; awayMs?: number }, today = localDay()): boolean {
  if (!screen.visible || screen.busy) return false;
  const route = screen.route ?? '';
  return (screen.builtOn !== today && DAY_SCREENS.has(route)) || ((screen.awayMs ?? 0) >= AWAY_MS && LIVE_SCREENS.has(route));
}

/** A sheet is open, or something is being written: building the screen again would throw it away. */
export function isBusy(): boolean {
  if (document.querySelector('dialog[open], [role="dialog"]')) return true;
  const field = document.activeElement;
  return field instanceof HTMLElement && field.matches('textarea, input:not([type="checkbox"], [type="radio"])') && !!(field as HTMLInputElement).value;
}
