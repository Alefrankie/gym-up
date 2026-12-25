import { describe, expect, it } from 'vitest';
import type { NutritionEntryDto } from '@gym-up/contracts';
import { usualMeals } from './usual-meals';

const meal = (day: number, name: string, calories: number): NutritionEntryDto => ({
  id: crypto.randomUUID(),
  loggedAt: new Date(Date.UTC(2026, 11, day)).toISOString(),
  totalCalories: calories,
  totalProtein: 1.4,
  totalCarbs: 2,
  totalFat: 3,
  foodItems: name ? [{ name, calories, protein: 1, carbs: 2, fat: 3 }] : [],
  userEdited: true,
  hasPhoto: false,
});

describe('usualMeals', () => {
  it('puts the most repeated first, then the most recent, with the latest figures', () => {
    const list = usualMeals([meal(1, 'Avena', 300), meal(2, 'Pasta', 700), meal(3, 'avena', 350), meal(4, 'Pollo', 500)], 'Comida');
    expect(list.map((m) => [m.name, m.calories])).toEqual([['avena', 350], ['Pollo', 500], ['Pasta', 700]]);
    expect(list[0]!.protein).toBe(1);
  });
  it('leaves out meals with no name and stops at the limit', () => {
    expect(usualMeals([meal(1, '', 1), meal(2, 'Comida', 2)], 'Comida')).toEqual([]);
    expect(usualMeals(Array.from({ length: 9 }, (_, i) => meal(i + 1, `m${i}`, 1)), 'Comida')).toHaveLength(6);
  });
});
