import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18n } from '#lib/i18n';
import { amount, newLogAttempt, readAmount, scaled, sendLogAttempt } from './recipes';

describe('Añadir a hoy', () => {
  it('retries the same entry when the response to the first send was lost', async () => {
    const sent: Array<{ id: string; servings: number }> = [];
    const attempt = newLogAttempt();
    attempt.servings = 1.5;

    await sendLogAttempt(attempt, async (body) => void sent.push(body));
    // The write landed but the answer never arrived, so the member taps again.
    await sendLogAttempt(attempt, async (body) => void sent.push(body));

    expect(sent[0]).toEqual({ id: attempt.entryId, servings: 1.5 });
    expect(sent[1]).toEqual(sent[0]);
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
