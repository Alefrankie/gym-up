import { expect, it } from 'vitest';
import type { NutritionEntryDto, UpdateMealRequest } from '@gym-up/contracts';
import { eatenAt, fieldTime, mealDays, MEALS_SHOWN, withChanges } from './meal-days';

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

it('adds what the server does not have yet, once, and hides what was deleted', () => {
  const sent = meal(3, 9, 100);
  const waiting = meal(3, 10, 200);
  const gone = meal(3, 11, 300);
  const list = withChanges([{ ...sent, hasPhoto: true }, gone], [waiting, sent], new Set([gone.id]));
  expect(list.map((e) => [e.id, e.hasPhoto])).toEqual([[waiting.id, false], [sent.id, true]]);
});

it('shows a correction made here over the copy of the server, without losing its photo', () => {
  const sent = { ...meal(3, 9, 100), hasPhoto: true };
  const waiting = meal(3, 10, 200);
  const fix = { totalCalories: 1000, totalProtein: 1, totalCarbs: 2, totalFat: 3, foodItems: [] };
  const list = withChanges([sent], [waiting], new Set(), new Map<string, UpdateMealRequest>([[sent.id, fix], [waiting.id, { ...fix, loggedAt: sent.loggedAt }]]));
  expect(list.map((e) => [e.totalCalories, e.hasPhoto, e.loggedAt])).toEqual([[1000, false, sent.loggedAt], [1000, true, sent.loggedAt]]);
});

it('reads when a meal was eaten, and refuses the future and the far past', () => {
  const now = new Date(2026, 11, 25, 9, 30, 40);
  expect(fieldTime(now)).toBe('2026-12-25T09:30');
  expect(eatenAt('', now)).toBe(now);
  expect(eatenAt('2026-12-25T09:30', now)).toBe(now);
  expect(eatenAt('2026-12-24T21:15', now)).toEqual(new Date(2026, 11, 24, 21, 15));
  expect(eatenAt('2026-12-25T09:31', now)).toBeNull();
  expect(eatenAt('2026-09-01T10:00', now)).toBeNull();
  expect(eatenAt('0002-01-01T10:00', now)).toBeNull();
});
