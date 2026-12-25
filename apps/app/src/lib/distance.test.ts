import { afterEach, describe, expect, it } from 'vitest';
import { i18n } from '#lib/i18n';
import { distanceText, distanceValue, parseDistance } from './distance';
import { setText } from './set-text';

describe('distance of a cardio set', () => {
  afterEach(() => i18n.set('es'));

  it('reads in kilometres, or miles for people in pounds', () => {
    i18n.set('es');
    expect(distanceText(5200, 'kg')).toBe('5,2\u00a0km');
    expect(setText(0, 'kg', 1, 1800, 5200)).toBe('30:00 · 5,2\u00a0km');
    expect(setText(0, 'kg', 1, 1800)).toBe('30:00');
    i18n.set('en');
    expect(distanceText(5000, 'lbs')).toBe('3.11\u00a0mi');
  });
  it('gives back what was typed', () => {
    i18n.set('es');
    for (const unit of ['kg', 'lbs'] as const) for (const typed of ['0,4', '3,1', '5,25', '10', '42,2', '100']) expect(distanceValue(parseDistance(typed, unit)!, unit)).toBe(typed);
    expect(parseDistance('5.2', 'kg')).toBe(5200);
  });
  it('takes a rower\'s metres, an empty box, and nothing else', () => {
    expect(parseDistance('2000', 'kg')).toBe(2000);
    expect(parseDistance('500', 'lbs')).toBe(500);
    expect(parseDistance('', 'kg')).toBeNull();
    expect(parseDistance('0', 'kg')).toBeNull();
    for (const bad of ['-3', 'abc', '5 km', '201,5', '900000']) expect(parseDistance(bad, 'kg')).toBeUndefined();
  });
});
