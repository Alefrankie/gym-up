import type { PhotoDto } from '@gym-up/contracts';
import { dayOf } from './dates';

const DAY = 86_400_000;

/** The time between two photos in the unit a person would say: days, then weeks, then months. `null` on the same day. */
export function timeApart(a: string, b: string): { unit: 'days' | 'weeks' | 'months'; n: number } | null {
  const days = Math.round(Math.abs(Date.parse(dayOf(a)) - Date.parse(dayOf(b))) / DAY);
  if (days === 0) return null;
  if (days < 14) return { unit: 'days', n: days };
  if (days < 63) return { unit: 'weeks', n: Math.round(days / 7) };
  return { unit: 'months', n: Math.round(days / 30.44) };
}

/** Always oldest first: "before" is never the newer photo, whatever was picked last. */
export const inOrder = (pair: PhotoDto[]): PhotoDto[] => [...pair].sort((a, b) => a.photoDate.localeCompare(b.photoDate));
