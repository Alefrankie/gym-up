import { dateLocale } from '#lib/i18n';
import { session } from '#lib/session';

export type WeightUnit = 'kg' | 'lbs';

export const KG_TO_LBS = 2.20462;

/** The unit the signed-in person reads weights in. Storage is always kg. */
export const weightUnit = (): WeightUnit => session.user?.weightUnit ?? 'kg';

/** Stored kilos in the unit shown. */
export const toDisplay = (kg: number, unit: WeightUnit): number => (unit === 'lbs' ? Math.round(kg * KG_TO_LBS * 10) / 10 : kg);

/** A load typed in the unit shown, as stored. Three decimals, so 135 lbs come back as 135 and not 134.9. */
export const toKg = (value: number, unit: WeightUnit): number => (unit === 'lbs' ? Math.round((value / KG_TO_LBS) * 1000) / 1000 : value);

/**
 * The same weight, only to be read. A set logged in pounds is stored as 41.957 kg: that reads as 42, the nearest
 * quarter, or with one decimal when no quarter is close. Never for a field or a comparison.
 */
export function readable(kg: number, unit: WeightUnit): number {
  if (unit === 'lbs') return toDisplay(kg, unit);
  const quarter = Math.round(kg * 4) / 4;
  return Math.abs(quarter - kg) < 0.05 ? quarter : Math.round(kg * 10) / 10;
}

/** A body weight typed in the unit shown, as stored: kilos with one decimal, two from pounds so 160 lbs stay 160. */
export const bodyToKg = (value: number, unit: WeightUnit): number => unit === 'lbs' ? Math.round((value / KG_TO_LBS) * 100) / 100 : Math.round(value * 10) / 10;

/** The body weights the API takes (25 to 300 kg), in the unit shown. */
export const bodyLimits = (unit: WeightUnit): { min: number; max: number } => (unit === 'lbs' ? { min: 56, max: 661 } : { min: 25, max: 300 });

/** A body weight as its box shows it, one decimal at most. */
export const bodyToDisplay = (kg: number, unit: WeightUnit): number => Math.round(toDisplay(kg, unit) * 10) / 10;

/** Weight lifted, whole, in the unit shown. */
export const toDisplayVolume = (kg: number, unit: WeightUnit): number => Math.round(unit === 'lbs' ? kg * KG_TO_LBS : kg);

/** Weight lifted in a session or a day, whole, without its unit: "6.372". */
export const volumeText = (kg: number, unit: WeightUnit = weightUnit()): string => toDisplayVolume(kg, unit).toLocaleString(dateLocale());

/** Weight lifted over a week or a month, for a big figure: tonnes with one decimal, or whole pounds. */
export const bigVolume = (kg: number, unit: WeightUnit = weightUnit()): { value: number; decimals: number; unit: 't' | 'lbs' } =>
  unit === 'lbs' ? { value: toDisplayVolume(kg, unit), decimals: 0, unit } : { value: Math.round(kg / 100) / 10, decimals: kg > 0 ? 1 : 0, unit: 't' };

/**
 * A weight as the reader writes it: "42,5" in Spanish and Portuguese, "42.5" in English. Never groups thousands,
 * so the same text can sit in a box and be read back (`parseWeight`).
 */
export const weightText = (value: number): string => value.toLocaleString(dateLocale(), { maximumFractionDigits: 2, useGrouping: false });

/** The heaviest load a set takes, in the unit shown: 500 kg. More is a slip, such as 825 for 82,5. */
export const maxWeight = (unit: WeightUnit): number => (unit === 'lbs' ? 1102 : 500);

/** What was typed in a weight box, with a comma or a dot; null when it is empty, negative, too heavy or not a number. */
export function parseWeight(text: string, unit: WeightUnit = weightUnit()): number | null {
  const raw = text.trim().replace(',', '.');
  const value = Number(raw);
  return raw !== '' && value >= 0 && value <= maxWeight(unit) ? value : null;
}
