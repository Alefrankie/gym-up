import { describe, expect, it } from 'vitest';
import { withoutThousands } from './number-format';

describe('withoutThousands', () => {
  it('reads a thousands mark, whichever the language writes', () => {
    for (const typed of ['2.200', '2,200', '2 200', ' 2200 ']) expect(withoutThousands(typed)).toBe('2200');
    expect(withoutThousands('12.500')).toBe('12500');
  });

  it('leaves decimals and the rest alone', () => {
    for (const typed of ['480,5', '480.55', '0.125', '', 'abc']) expect(withoutThousands(typed)).toBe(typed);
  });
});
