import { describe, expect, it } from 'vitest';
import { i18n } from '#lib/i18n';
import { loadText, repsLabel, sessionTotal, setText } from './set-text';

describe('a set as text', () => {
  it('leaves the weight out when there was none', () => {
    i18n.set('en');
    expect(setText(57.5, 'kg', 10)).toBe('57.5 kg × 10');
    expect(setText(0, 'kg', 12)).toBe('12 reps');
    expect(repsLabel(1)).toBe('1 rep');
  });
  it('joins body weight and added weight, only what there is', () => {
    i18n.set('en');
    expect(loadText(10, 75)).toBe('75 + 10');
    expect(loadText(0, 75)).toBe('75');
    expect(loadText(20, null)).toBe('20');
    expect(loadText(0, null)).toBe('');
  });
  it('adds a session up in reps only when nothing was lifted', () => {
    i18n.set('en');
    expect(sessionTotal({ totalVolume: 1200, totalReps: 60 })).toEqual({ value: '1,200', unit: 'kg' });
    expect(sessionTotal({ totalVolume: 0, totalReps: 60 })).toEqual({ value: '60', unit: 'reps' });
    expect(sessionTotal({ totalVolume: 0 })).toBeNull();
  });
});
