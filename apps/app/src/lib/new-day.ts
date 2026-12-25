import { localDay } from '#lib/dates';

/** Screens that say what today is or has: left open overnight, they would show, and save, yesterday. */
const DAY_SCREENS = new Set(['/dashboard', '/progress', '/supplements', '/nutrition']);

/** Whether the screen must be built again: it was built on another day and nobody is in the middle of something. */
export function isStale(screen: { route: string | null | undefined; builtOn: string; visible: boolean; busy: boolean }, today = localDay()): boolean {
  return screen.builtOn !== today && screen.visible && !screen.busy && DAY_SCREENS.has(screen.route ?? '');
}

/** A sheet is open, or something is being written: building the screen again would throw it away. */
export function isBusy(): boolean {
  if (document.querySelector('dialog[open], [role="dialog"]')) return true;
  const field = document.activeElement;
  return field instanceof HTMLElement && field.matches('textarea, input:not([type="checkbox"], [type="radio"])') && !!(field as HTMLInputElement).value;
}
