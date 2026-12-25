/** Dates as people say them, in the app's language, on the phone's own calendar. */

import { dateLocale, t } from '#lib/i18n';

const fromDay = (ymd: string) => new Date(`${ymd}T12:00:00`);

/** "jueves, 29 de octubre" */
export const longDate = (d = new Date()) => d.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' });

/** "29 oct" */
export const shortDay = (ymd: string) => fromDay(ymd).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' }).replace('.', '');

/** "Hoy", "Ayer", "lun 27 oct" */
export function relativeDay(ymd: string, today: string): string {
  const diff = Math.round((fromDay(today).getTime() - fromDay(ymd).getTime()) / 86_400_000);
  if (diff === 0) return t('common.today');
  if (diff === 1) return t('common.yesterday');
  return fromDay(ymd).toLocaleDateString(dateLocale(), { weekday: 'short', day: 'numeric', month: 'short' }).replaceAll('.', '');
}

/** The same where it stands alone, as a title or a button: "Ayer", "Lun 27 oct". Only the first letter: months stay in lower case. */
export const dayTitle = (ymd: string, today: string): string => relativeDay(ymd, today).replace(/^./, (c) => c.toUpperCase());

/** The day a date from the server falls on: some come as a day ("2026-12-17"), others as a moment. */
export const dayOf = (date: string): string => (date.length === 10 ? date : localDay(new Date(date)));

/** Calendar days since then: a workout last night was yesterday, however few hours ago. */
export const daysSince = (date: string, now = new Date()): number =>
  Math.max(0, Math.round((fromDay(localDay(now)).getTime() - fromDay(dayOf(date)).getTime()) / 86_400_000));

/** Name of the phone's time zone (`America/Mexico_City`), asked each time: people travel with the app open. */
export function timeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/** Today on the phone's own calendar (not UTC): a supplement taken at 23:30 counts for today. */
export function localDay(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** The day a workout was logged for, when that was earlier than the day it was written down; undefined for a live one. */
export function loggedForDay(workout: { workoutDate: string; startedAt: string }): string | undefined {
  const day = localDay(new Date(workout.workoutDate));
  return day < localDay(new Date(workout.startedAt)) ? day : undefined;
}
