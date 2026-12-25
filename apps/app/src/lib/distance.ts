import { MAX_SET_DISTANCE_M } from '@gym-up/contracts';
import { weightText, type WeightUnit } from '#lib/weight';

/** People who lift in pounds run in miles. */
export const distanceUnit = (unit: WeightUnit): 'km' | 'mi' => (unit === 'lbs' ? 'mi' : 'km');
const metresPer = (unit: WeightUnit): number => (unit === 'lbs' ? 1609.344 : 1000);

/** Stored metres in the unit shown, two decimals at most. */
export const toDistance = (metres: number, unit: WeightUnit): number => Math.round((metres / metresPer(unit)) * 100) / 100;

/** Stored metres as their box shows them, without the unit: "5,2". */
export const distanceValue = (metres: number, unit: WeightUnit): string => weightText(toDistance(metres, unit));

/** A distance to be read: "5,2 km", never split between two lines. */
export const distanceText = (metres: number, unit: WeightUnit): string => `${distanceValue(metres, unit)}\u00a0${distanceUnit(unit)}`;

/**
 * Metres from what was typed. An empty box or a zero is "not noted" (null); undefined means it is not a distance.
 * A rower counts metres: a whole number too long to be kilometres ("2000") is read as metres.
 */
export function parseDistance(text: string, unit: WeightUnit): number | null | undefined {
  const raw = text.trim().replace(',', '.');
  if (raw === '') return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return undefined;
  if (value === 0) return null;
  const metres = Math.round(value * metresPer(unit));
  if (metres >= 1 && metres <= MAX_SET_DISTANCE_M) return metres;
  return Number.isInteger(value) && value <= MAX_SET_DISTANCE_M ? value : undefined;
}
