import { describe, expect, it } from 'vitest';
import type { WorkoutExportRowDto } from '@gym-up/contracts';
import { formatHistoryCsv, formatHistoryJson, safeCsvCell } from './export-history';

const row = (overrides: Partial<WorkoutExportRowDto> = {}): WorkoutExportRowDto => ({
  workoutId: '00000000-0000-0000-0000-000000000001',
  workoutDate: '2026-12-28T18:00:00.000Z',
  routineName: 'Empuje A',
  status: 'completed',
  durationSeconds: 3000,
  exerciseName: 'Press banca',
  setNumber: 1,
  dropIndex: 0,
  setType: 'normal',
  weightKg: 80,
  reps: 8,
  repsRight: null,
  durationSetSeconds: null,
  distanceM: null,
  completed: true,
  ...overrides,
});

describe('safeCsvCell', () => {
  it('neutralizes spreadsheet formula prefixes and quotes commas and quotes', () => {
    expect(safeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(safeCsvCell('+cmd|x')).toBe("'+cmd|x");
    expect(safeCsvCell('-1+1')).toBe("'-1+1");
    expect(safeCsvCell('@evil')).toBe("'@evil");
    expect(safeCsvCell('Press, "inclinado"')).toBe('"Press, ""inclinado"""');
    expect(safeCsvCell(null)).toBe('');
  });
});

describe('formatHistoryCsv & formatHistoryJson', () => {
  it('formats CSV in kg or lbs with UTF-8 BOM and sanitized values', () => {
    const csvKg = formatHistoryCsv([row({ routineName: '=HYPERLINK("x")' })], 'kg');
    expect(csvKg.startsWith('\uFEFFdate,routine,status,')).toBe(true);
    expect(csvKg).toContain("'=HYPERLINK(\"\"x\"\")");
    expect(csvKg).toContain(',80,8,');

    const csvLbs = formatHistoryCsv([row({ weightKg: 100 })], 'lbs');
    expect(csvLbs).toContain('weight_lbs');
    expect(csvLbs).toContain(',220.5,8,');
  });

  it('formats structured JSON with exportedAt, unit and rows', () => {
    const json = formatHistoryJson({ exportedAt: '2026-12-30T00:00:00.000Z', rows: [row()] }, 'kg');
    const parsed = JSON.parse(json) as { weightUnit: string; rows: WorkoutExportRowDto[] };
    expect(parsed.weightUnit).toBe('kg');
    expect(parsed.rows).toHaveLength(1);
  });
});
