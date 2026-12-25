import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18n } from '#lib/i18n';
import { bigVolume, bodyLimits, bodyToDisplay, bodyToKg, parseWeight, toDisplay, toKg, volumeText, weightText } from './weight';

const inLanguage = (l: 'es' | 'en' | 'pt') => vi.spyOn(i18n, 'locale', 'get').mockReturnValue(l);
afterEach(() => vi.restoreAllMocks());

describe('weights', () => {
  it('uses the decimal mark of the language', () => {
    inLanguage('es');
    expect(weightText(42.5)).toBe('42,5');
    inLanguage('pt');
    expect(weightText(41.25)).toBe('41,25');
    inLanguage('en');
    expect(weightText(42.5)).toBe('42.5');
    expect(weightText(60)).toBe('60');
  });

  it('reads back what it shows, in every language', () => {
    for (const l of ['es', 'en', 'pt'] as const) {
      inLanguage(l);
      for (const v of [0, 2.5, 41.25, 100, 499.5]) expect(parseWeight(weightText(v))).toBe(v);
    }
  });

  it('shows weight lifted in the unit of the reader', () => {
    inLanguage('en');
    expect(volumeText(6372, 'kg')).toBe('6,372');
    expect(volumeText(6372, 'lbs')).toBe('14,048');
    expect(bigVolume(6372, 'kg')).toEqual({ value: 6.4, decimals: 1, unit: 't' });
    expect(bigVolume(0, 'kg')).toEqual({ value: 0, decimals: 0, unit: 't' });
    expect(bigVolume(6372, 'lbs')).toEqual({ value: 14048, decimals: 0, unit: 'lbs' });
  });

  it('keeps a body weight through its box, half kilos included', () => {
    for (const kg of [72.5, 60, 81.3]) expect(bodyToKg(bodyToDisplay(kg, 'kg'), 'kg')).toBe(kg);
    for (let lb = 100; lb <= 300; lb += 0.5) expect(bodyToDisplay(bodyToKg(lb, 'lbs'), 'lbs')).toBe(lb);
    // Switching to pounds and back still reads the same.
    for (const kg of [72.5, 60, 81.3]) expect(bodyToDisplay(bodyToKg(bodyToDisplay(kg, 'lbs'), 'lbs'), 'kg')).toBe(kg);
  });

  it('offers only body weights the API takes', () => {
    for (const unit of ['kg', 'lbs'] as const) {
      const { min, max } = bodyLimits(unit);
      expect(bodyToKg(min, unit)).toBeGreaterThanOrEqual(25);
      expect(bodyToKg(max, unit)).toBeLessThanOrEqual(300);
    }
  });

  it('accepts a comma or a dot and refuses the rest', () => {
    expect(parseWeight(' 42,5 ')).toBe(42.5);
    expect(parseWeight('42.5')).toBe(42.5);
    expect(parseWeight('')).toBeNull();
    expect(parseWeight('-5')).toBeNull();
    expect(parseWeight('abc')).toBeNull();
  });

  it('refuses a load nobody lifts, in either unit', () => {
    expect(parseWeight('825', 'kg')).toBeNull();
    expect(parseWeight('825', 'lbs')).toBe(825);
    expect(parseWeight('1500', 'lbs')).toBeNull();
  });

  it('gives back the pounds that were planned', () => {
    for (let lb = 0; lb <= 1100; lb += 2.5) expect(toDisplay(toKg(lb, 'lbs'), 'lbs')).toBe(lb);
    expect(toKg(42.5, 'kg')).toBe(42.5);
  });
});
