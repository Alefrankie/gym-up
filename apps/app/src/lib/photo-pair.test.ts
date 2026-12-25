import { describe, expect, it } from 'vitest';
import type { PhotoDto } from '@gym-up/contracts';
import { inOrder, timeApart } from './photo-pair';

const at = (day: string, hour = 12) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).toISOString();

describe('timeApart', () => {
  it('counts calendar days, not hours', () => {
    expect(timeApart(at('2026-03-01', 8), at('2026-03-01', 22))).toBeNull();
    expect(timeApart(at('2026-03-01', 23), at('2026-03-02', 1))).toEqual({ unit: 'days', n: 1 });
  });
  it('moves to weeks and months as the gap grows, in either order', () => {
    expect(timeApart(at('2026-03-01'), at('2026-03-14'))).toEqual({ unit: 'days', n: 13 });
    expect(timeApart(at('2026-03-15'), at('2026-03-01'))).toEqual({ unit: 'weeks', n: 2 });
    expect(timeApart(at('2026-01-01'), at('2026-03-04'))).toEqual({ unit: 'weeks', n: 9 });
    expect(timeApart(at('2026-01-01'), at('2026-04-01'))).toEqual({ unit: 'months', n: 3 });
  });
});

it('puts the older photo first', () => {
  const p = (id: string, photoDate: string): PhotoDto => ({ id, photoDate, caption: null, contentType: 'image/jpeg' });
  expect(inOrder([p('new', at('2026-05-01')), p('old', at('2026-01-01'))]).map((x) => x.id)).toEqual(['old', 'new']);
});
