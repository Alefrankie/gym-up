import { describe, expect, it } from 'vitest';
import { yearGrid } from './year-grid';

describe('yearGrid', () => {
  it('ends with the week of today, Monday to Sunday, and marks the days to come', () => {
    const grid = yearGrid('2026-12-24'); // Thursday
    expect(grid).toHaveLength(53);
    expect(grid.at(-1)!.map((d) => d.date)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
    expect(grid.at(-1)!.map((d) => d.future)).toEqual([false, false, false, false, true, true, true]);
    expect(grid[0]![0]!.date).toBe('2025-12-22');
  });

  it('a Sunday closes its week and a Monday opens one', () => {
    expect(yearGrid('2026-12-27').at(-1)!.at(-1)).toEqual({ date: '2026-12-27', future: false });
    expect(yearGrid('2026-12-28').at(-1)![0]).toEqual({ date: '2026-12-28', future: false });
  });
});
