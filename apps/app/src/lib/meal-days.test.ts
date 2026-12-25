import { expect, it } from 'vitest';
import type { NutritionEntryDto } from '@gym-up/contracts';
import { mealDays, MEALS_SHOWN } from './meal-days';

const meal = (day: number, hour: number, totalCalories: number): NutritionEntryDto => ({
  id: crypto.randomUUID(),
  loggedAt: new Date(2026, 11, day, hour).toISOString(),
  totalCalories,
  totalProtein: 0,
  totalCarbs: 0,
  totalFat: 0,
  foodItems: [],
  userEdited: true,
  hasPhoto: false,
});

it('groups by the day on the phone, newest first, with the sum of each day', () => {
  const days = mealDays([meal(3, 1, 200), meal(4, 9, 300), meal(3, 23, 500)]);
  expect(days.map((d) => [d.day, d.calories, d.meals.length])).toEqual([['2026-12-04', 300, 1], ['2026-12-03', 700, 2]]);
  expect(days[1]!.meals[0]!.totalCalories).toBe(500);
});

it('gives no sum for the oldest day of a full list, which may have more meals', () => {
  const list = Array.from({ length: MEALS_SHOWN }, (_, i) => meal(i < 28 ? 9 : 8, 10, 10));
  expect(mealDays(list).map((d) => d.calories)).toEqual([280, null]);
});
