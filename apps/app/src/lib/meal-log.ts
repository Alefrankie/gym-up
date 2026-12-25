import type { LogMealRequest, NutritionEntryDto, UpdateMealRequest } from '@gym-up/contracts';
import { updateCached } from './offline/cache';
import { sync } from './offline/sync.svelte';
import { MEALS_SHOWN, withChanges } from './meal-days';

/** The meals the day screen lists, and the key they are cached under. */
export const ENTRIES = `/nutrition/entries?limit=${MEALS_SHOWN}`;

/** The entry the server will make of a meal, to show it before it is sent. */
export const asEntry = ({ imageBase64: _, mimeType: __, loggedAt, ...meal }: LogMealRequest): NutritionEntryDto => ({
  ...meal,
  totalCalories: Math.round(meal.totalCalories),
  totalProtein: Math.round(meal.totalProtein),
  totalCarbs: Math.round(meal.totalCarbs),
  totalFat: Math.round(meal.totalFat),
  loggedAt: loggedAt ?? new Date().toISOString(),
  hasPhoto: false,
});

/** Corrects a saved meal, through the same queue. */
export async function editMeal(mealId: string, changes: UpdateMealRequest): Promise<void> {
  await sync.enqueue({ type: 'edit-meal', mealId, changes });
  await updateCached<NutritionEntryDto[]>(ENTRIES, (list) => withChanges(list, [], new Set(), new Map([[mealId, changes]])));
}

/** Saves a meal on the phone first, so it is never lost for lack of signal; the queue sends it. */
export async function saveMeal(meal: LogMealRequest): Promise<NutritionEntryDto> {
  await sync.enqueue({ type: 'log-meal', meal });
  const entry = asEntry(meal);
  await updateCached<NutritionEntryDto[]>(ENTRIES, (list) => withChanges(list, [entry], new Set()));
  return entry;
}
