import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18n } from '#lib/i18n';
import { dayLabel, focusLabel } from './plan-names';

const inLanguage = (l: 'es' | 'en' | 'pt') => vi.spyOn(i18n, 'locale', 'get').mockReturnValue(l);
afterEach(() => vi.restoreAllMocks());

describe('plan names', () => {
  it('shows a starting program in the reader\'s language, whichever it was stored in', () => {
    inLanguage('es');
    expect(dayLabel('Thursday')).toBe('Jueves');
    expect(focusLabel('Quads + Adductors')).toBe('Cuádriceps + Aductores');
    inLanguage('en');
    expect(dayLabel('Miércoles')).toBe('Wednesday');
    expect(focusLabel('Piernas + Glúteos')).toBe('Legs + Glutes');
    inLanguage('pt');
    expect(dayLabel('Monday')).toBe('Segunda');
    expect(focusLabel('Back + Biceps')).toBe('Costas + Bíceps');
  });

  it('leaves what a person wrote as it is', () => {
    inLanguage('es');
    expect(dayLabel('Upper A')).toBe('Upper A');
    expect(dayLabel('Monday heavy')).toBe('Monday heavy');
    expect(focusLabel('Chest + mobility')).toBe('Chest + mobility');
    expect(focusLabel('')).toBe('');
  });
});
