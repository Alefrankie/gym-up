import type { NutritionEntryDto } from '@gym-up/contracts';

export interface UsualMeal {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** The longest name a meal can be saved with. */
const MAX_NAME = 120;

export const mealName = (e: Pick<NutritionEntryDto, 'foodItems'>): string => e.foodItems.map((f) => f.name).join(', ');

/**
 * What this person eats again and again, most repeated first and then most recent, each with its latest figures.
 * `unnamed` is what a meal saved without a name is called: it says nothing about what to repeat.
 */
export function usualMeals(entries: NutritionEntryDto[], unnamed: string, max = 6): UsualMeal[] {
  const found = new Map<string, { meal: UsualMeal; times: number }>();
  for (const e of [...entries].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt))) {
    const name = mealName(e).trim().slice(0, MAX_NAME);
    if (!name || name === unnamed) continue;
    const same = found.get(name.toLowerCase());
    if (same) same.times++;
    else found.set(name.toLowerCase(), { times: 1, meal: { name, calories: Math.round(e.totalCalories), protein: Math.round(e.totalProtein), carbs: Math.round(e.totalCarbs), fat: Math.round(e.totalFat) } });
  }
  // The sort is stable, so meals eaten the same number of times stay newest first.
  return [...found.values()].sort((a, b) => b.times - a.times).slice(0, max).map((f) => f.meal);
}
