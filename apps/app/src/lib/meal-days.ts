import type { NutritionEntryDto, UpdateMealRequest } from '@gym-up/contracts';
import { dayOf, localDay } from './dates';

/** How many meals the screen asks for. */
export const MEALS_SHOWN = 30;

export interface MealDay {
  /** YYYY-MM-DD on the phone's calendar. */
  day: string;
  meals: NutritionEntryDto[];
  /** Null when the list may have been cut in the middle of this day: its sum would be too low. */
  calories: number | null;
}

/**
 * The server's list with what this phone changed and the server may not have yet. The server's copy of a meal wins:
 * it knows whether the photo arrived. A correction made here wins over both.
 */
export function withChanges(
  server: NutritionEntryDto[],
  added: NutritionEntryDto[],
  deleted: ReadonlySet<string>,
  edited: ReadonlyMap<string, UpdateMealRequest> = new Map(),
): NutritionEntryDto[] {
  const known = new Set(server.map((e) => e.id));
  return [...added.filter((e) => !known.has(e.id)), ...server]
    .filter((e) => !deleted.has(e.id))
    .map((e) => (edited.has(e.id) ? { ...e, ...edited.get(e.id), userEdited: true } : e));
}

/** The oldest a meal can be when it is written down; the server takes up to 60 days, and a queued one needs time to arrive. */
const OLDEST_DAYS = 59;

/** A moment as a date and time field holds it: the phone's own clock, to the minute. */
export const fieldTime = (d: Date): string => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${localDay(d)}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export const oldestMeal = (now = new Date()): Date => new Date(now.getTime() - OLDEST_DAYS * 86_400_000);

/** When the meal was eaten. Empty means now; null when it is ahead of now or too long ago. */
export function eatenAt(field: string, now = new Date()): Date | null {
  if (!field || field === fieldTime(now)) return now;
  const at = new Date(field);
  return at <= now && at >= oldestMeal(now) ? at : null;
}

/** The meals by day, newest first. */
export function mealDays(entries: NutritionEntryDto[]): MealDay[] {
  const days = new Map<string, NutritionEntryDto[]>();
  for (const e of [...entries].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt))) {
    const day = dayOf(e.loggedAt);
    const meals = days.get(day);
    if (meals) meals.push(e);
    else days.set(day, [e]);
  }
  const cut = entries.length >= MEALS_SHOWN;
  return [...days].map(([day, meals], i) => ({
    day,
    meals,
    calories: cut && i === days.size - 1 ? null : Math.round(meals.reduce((sum, e) => sum + e.totalCalories, 0)),
  }));
}
