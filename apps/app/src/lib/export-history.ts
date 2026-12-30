import type { WeightUnit, WorkoutExportResponse, WorkoutExportRowDto } from '@gym-up/contracts';
import { toDisplay } from '#lib/weight';

const FORMULA_START = /^[=+\-@\t\r]/;

/** Escapes a CSV cell and neutralizes spreadsheet formula injection (=, +, -, @, tab, CR). */
export function safeCsvCell(raw: string | number | boolean | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  let text = String(raw);
  if (FORMULA_START.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

/** Formats exported workout rows into a UTF-8 CSV (with BOM for Excel) in the user's display unit. */
export function formatHistoryCsv(rows: readonly WorkoutExportRowDto[], unit: WeightUnit): string {
  const header = [
    'date',
    'routine',
    'status',
    'duration_s',
    'exercise',
    'set',
    'drop',
    'type',
    `weight_${unit}`,
    'reps',
    'reps_right',
    'set_seconds',
    'distance_m',
    'completed',
  ].join(',');
  const lines = rows.map((r) => {
    const weight = Math.round(toDisplay(r.weightKg, unit) * 100) / 100;
    return [
      safeCsvCell(r.workoutDate.slice(0, 10)),
      safeCsvCell(r.routineName),
      safeCsvCell(r.status),
      safeCsvCell(r.durationSeconds),
      safeCsvCell(r.exerciseName),
      safeCsvCell(r.setNumber),
      safeCsvCell(r.dropIndex),
      safeCsvCell(r.setType),
      safeCsvCell(weight),
      safeCsvCell(r.reps),
      safeCsvCell(r.repsRight),
      safeCsvCell(r.durationSetSeconds),
      safeCsvCell(r.distanceM),
      safeCsvCell(r.completed ? '1' : '0'),
    ].join(',');
  });
  return `\uFEFF${[header, ...lines].join('\r\n')}\r\n`;
}

/** Formats exported workout rows into structured JSON with unit metadata. */
export function formatHistoryJson(data: WorkoutExportResponse, unit: WeightUnit): string {
  return JSON.stringify({ exportedAt: data.exportedAt, weightUnit: unit, rows: data.rows }, null, 2);
}

/** Triggers a browser file download and cleans up its temporary object URL. */
export function downloadTextFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
