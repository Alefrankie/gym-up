import { describe, expect, it } from 'vitest';
import { logMealRequestSchema, MEAL_LIMITS, nutritionEntrySchema } from './nutrition';

const id = '0f0f0f0f-0f0f-4f0f-8f0f-0f0f0f0f0f0f';
const meal = (totalCalories: number) => ({ id, totalCalories, totalProtein: 1, totalCarbs: 1, totalFat: 1, foodItems: [] });

describe('meal limits', () => {
  it('refuses a figure that is a typing slip', () => {
    expect(logMealRequestSchema.safeParse(meal(MEAL_LIMITS.calories)).success).toBe(true);
    expect(logMealRequestSchema.safeParse(meal(MEAL_LIMITS.calories + 1)).success).toBe(false);
  });
  it('still reads one saved before the limit', () => {
    expect(nutritionEntrySchema.safeParse({ ...meal(50_000), loggedAt: new Date().toISOString(), userEdited: true, hasPhoto: false }).success).toBe(true);
  });
});
