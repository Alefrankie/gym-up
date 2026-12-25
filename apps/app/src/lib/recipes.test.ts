import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { logMealRequestSchema } from '@gym-up/contracts';
import { i18n } from '#lib/i18n';
import { amount, newLogAttempt, readAmount, recipeMeal, scaled } from './recipes';

describe('Añadir a hoy', () => {
  const macros = { calories: 333, protein: 21, carbs: 40, fat: 9 };

  it('makes a meal of the servings eaten that the server accepts, with the same id on a retry', () => {
    const attempt = { ...newLogAttempt(), servings: 1.5 };
    const meal = recipeMeal('Lentejas', macros, attempt)!;
    expect(logMealRequestSchema.parse(meal)).toMatchObject({
      id: attempt.entryId,
      totalCalories: 500,
      totalProtein: 32,
      foodItems: [{ name: 'Lentejas', calories: 500, protein: 32, carbs: 60, fat: 14 }],
    });
    expect(recipeMeal('Lentejas', macros, attempt)!.id).toBe(meal.id);
  });

  it('refuses more than one meal can hold, which the server would drop later', () => {
    expect(recipeMeal('Cocido', { ...macros, calories: 900 }, { ...newLogAttempt(), servings: 12 })).toBeNull();
    expect(recipeMeal('Arroz', { ...macros, carbs: 101 }, { ...newLogAttempt(), servings: 10 })).toBeNull();
  });

  it('mints a new entry for a new attempt, so logging twice on purpose still logs twice', async () => {
    expect(newLogAttempt().entryId).not.toBe(newLogAttempt().entryId);
  });
});

describe('ingredient amounts', () => {
  const inLanguage = (l: 'es' | 'en' | 'pt') => vi.spyOn(i18n, 'locale', 'get').mockReturnValue(l);
  afterEach(() => vi.restoreAllMocks());

  it('reads decimals, fractions and thousands', () => {
    inLanguage('es');
    for (const [typed, value] of [['1,5', 1.5], ['1.5', 1.5], ['1/2', 0.5], ['1 1/2', 1.5], ['½', 0.5], ['1½', 1.5], ['2 ¼', 2.25], ['1.200', 1200], ['0,125', 0.125], ['400', 400]] as const) expect(readAmount(typed), typed).toBe(value);
    inLanguage('en');
    expect(readAmount('1,200')).toBe(1200);
    expect(readAmount('1.250')).toBe(1.25);
  });

  it('refuses what is not an amount', () => {
    for (const typed of ['', 'al gusto', '1/0', '-2', '1-2', 'x½']) expect(readAmount(typed), typed).toBeNull();
  });

  it('shows cups and pieces in fractions, and grams in decimals', () => {
    inLanguage('es');
    expect(amount(0.25, 'taza', '')).toBe('¼ taza');
    expect(amount(1.5, null, '')).toBe('1½');
    expect(amount(scaled(1, 1 / 3), 'taza', '')).toBe('⅓ taza');
    expect(amount(2.5, 'g', '')).toBe('2,5 g');
    expect(amount(0.25, 'kg', '')).toBe('0,25 kg');
    expect(amount(400, 'g', '')).toBe('400 g');
    expect(amount(1, 'taza', '')).toBe('1 taza');
    expect(amount(null, null, 'al gusto')).toBe('al gusto');
  });
});
