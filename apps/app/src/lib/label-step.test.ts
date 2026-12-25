import { describe, expect, it } from 'vitest';
import { labelStep } from './label-step';

const many = (n: number, text: string) => Array.from({ length: n }, () => text);

describe('labelStep', () => {
  it('writes every label when they fit', () => {
    expect(labelStep(326, many(6, '52,5'), many(6, '21 dic'), 16)).toBe(1);
  });
  it('skips labels when twelve sessions share a phone', () => {
    expect(labelStep(326, many(12, '52,5'), many(12, '21 dic'), 16)).toBe(2);
  });
  it('skips more with long volumes and with large text', () => {
    expect(labelStep(326, many(12, '12.450'), many(12, '21 dic'), 16)).toBeGreaterThan(1);
    expect(labelStep(232, many(6, '52,5'), many(6, '21 dic'), 32)).toBe(2);
  });
  it('writes them all until the width is known', () => {
    expect(labelStep(0, many(12, '52,5'), many(12, '21 dic'), 16)).toBe(1);
  });
});
