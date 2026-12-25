// Recipe book helpers (DR-0029): shared by the list, the detail and the editor.
//
// Photos need the bearer token, so they load as blobs through the API client. The bytes are also kept in
// IndexedDB: a recipe opened once must still show its photos in a kitchen with no signal, which is the
// normal condition there.

import { fetchBlob } from '#lib/api/binary';
import { NetworkError } from '#lib/api/errors';
import { dateLocale, type MessageKey } from '#lib/i18n';
import { kv } from '#lib/offline/idb';
import { MEAL_LIMITS, type LogMealRequest, type RecipeMacrosDto, type RecipeTag } from '@gym-up/contracts';

const photoUrls = new Map<string, Promise<string>>();
const photoKey = (photoId: string) => `recipe-photo:${photoId}`;

async function loadPhoto(recipeId: string, photoId: string): Promise<string> {
  try {
    const blob = await fetchBlob(`/recipes/${recipeId}/photos/${photoId}/file`);
    // Not awaited: the screen shows the photo now and the offline copy is a bonus.
    void kv.set(photoKey(photoId), blob).catch(() => undefined);
    return URL.createObjectURL(blob);
  } catch (e) {
    if (!(e instanceof NetworkError)) throw e;
    const saved = await kv.get<Blob>(photoKey(photoId));
    if (!saved) throw e;
    return URL.createObjectURL(saved);
  }
}

/** Object URL for one recipe photo, fetched once per session. */
export function recipePhotoUrl(recipeId: string, photoId: string): Promise<string> {
  let url = photoUrls.get(photoId);
  if (!url) {
    url = loadPhoto(recipeId, photoId);
    url.catch(() => photoUrls.delete(photoId));
    photoUrls.set(photoId, url);
  }
  return url;
}

/** After replacing a photo the old object URL points at bytes the server already deleted. */
export function forgetRecipePhoto(photoId: string): void {
  const url = photoUrls.get(photoId);
  photoUrls.delete(photoId);
  url?.then((u) => URL.revokeObjectURL(u)).catch(() => undefined);
  void kv.delete(photoKey(photoId)).catch(() => undefined);
}

/** Spanish writes 4,5 and English 4.5; `digits` caps the decimals shown. */
export function num(value: number, digits = 0): string {
  return value.toLocaleString(dateLocale(), { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

/** Ingredient amounts scale with the servings the cook picked. Small ones keep two decimals: a quarter of a cup is not 0.3. */
export function scaled(quantity: number, factor: number): number {
  const value = quantity * factor;
  const precision = value < 10 ? 100 : 10;
  return Math.round(value * precision) / precision;
}

const FRACTIONS: [string, number][] = [['¼', 1 / 4], ['⅓', 1 / 3], ['½', 1 / 2], ['⅔', 2 / 3], ['¾', 3 / 4]];
/** Weighed or measured on a scale or a jug, which read decimals; cups, spoons and pieces read fractions. */
const METRIC = /^(k|m|c|d)?(g|gr|l|lt)\.?$|^(gram|kilo|litr|liter|mili|milli)/i;

/**
 * What a cook types as an amount: "1,5", "1.5", "1/2", "1 1/2", "½" or "1½", and "1.200" in a language that
 * marks thousands with that sign. Null when it is not an amount.
 */
export function readAmount(text: string): number | null {
  const decimal = num(1.5, 1)[1]!;
  let raw = text.trim();
  if (/^[1-9]\d?[.,]\d{3}$/.test(raw) && !raw.includes(decimal)) raw = raw.replace(/[.,]/, '');
  const glyph = FRACTIONS.find(([sign]) => raw.endsWith(sign));
  const whole = glyph ? raw.slice(0, -1).trim() : raw;
  if (glyph) return whole === '' ? glyph[1] : /^\d+$/.test(whole) ? Number(whole) + glyph[1] : null;
  const parts = /^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/.exec(raw);
  if (parts) return Number(parts[3]) === 0 ? null : Number(parts[1] ?? 0) + Number(parts[2]) / Number(parts[3]);
  const value = Number(raw.replace(',', '.'));
  return raw !== '' && Number.isFinite(value) && value >= 0 ? value : null;
}

/** An amount as a recipe writes it: "1½" of a cup or a lemon, "2,5" of a gram. */
function kitchen(quantity: number, unit: string | null): string {
  const whole = Math.floor(quantity);
  const near = quantity < 10 && !(unit && METRIC.test(unit.trim())) ? FRACTIONS.find(([, part]) => Math.abs(quantity - whole - part) < 0.011) : undefined;
  return near ? `${whole || ''}${near[0]}` : num(quantity, quantity < 10 ? 2 : 1);
}

/** "400 g", "½ limón", or "al gusto" when the amount was never numeric. */
export function amount(quantity: number | null, unit: string | null, toTaste: string): string {
  if (quantity === null) return toTaste;
  return unit ? `${kitchen(quantity, unit)} ${unit}` : kitchen(quantity, unit);
}

/** "hace 3 días" / "3 days ago" for the last week, then a plain date. */
export function relativeWhen(iso: string): string {
  const then = new Date(iso);
  const days = Math.round((then.getTime() - Date.now()) / 86_400_000);
  if (Math.abs(days) <= 6) {
    return new Intl.RelativeTimeFormat(dateLocale(), { numeric: 'auto' }).format(days, 'day');
  }
  const sameYear = then.getFullYear() === new Date().getFullYear();
  return then.toLocaleDateString(dateLocale(), {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export const tagKey = (tag: RecipeTag): MessageKey => `recipes.tag.${tag}` as MessageKey;

/** Order the editor shows the tags in. */
export const RECIPE_TAGS: readonly RecipeTag[] = [
  'alto-proteina',
  'sin-horno',
  'air-fryer',
  'vegetariana',
  'vegana',
  'sin-lactosa',
  'meal-prep',
  'desayuno',
  'snack',
];

/** Only the three content types the API accepts; a canvas re-encode always produces JPEG. */
export function photoMime(blob: Blob): 'image/jpeg' | 'image/png' | 'image/webp' {
  return blob.type === 'image/png' || blob.type === 'image/webp' ? blob.type : 'image/jpeg';
}

/**
 * One "Añadir a hoy" attempt. The id is minted when the sheet opens and reused on every retry, so a
 * response lost after the write returns the same entry instead of logging the meal twice.
 */
export interface RecipeLogAttempt {
  entryId: string;
  servings: number;
}

export function newLogAttempt(): RecipeLogAttempt {
  return { entryId: crypto.randomUUID(), servings: 1 };
}

/**
 * The meal an attempt stands for, with the macros of the servings eaten. Null when it is more than one meal can
 * hold. Retrying the same attempt gives the same id; opening the sheet again mints a new one, which is how a
 * member logs the same recipe twice on purpose.
 */
export function recipeMeal(title: string, macros: RecipeMacrosDto, attempt: RecipeLogAttempt, now = new Date()): LogMealRequest | null {
  const eaten = (perServing: number) => Math.round(perServing * attempt.servings);
  const total = { calories: eaten(macros.calories), protein: eaten(macros.protein), carbs: eaten(macros.carbs), fat: eaten(macros.fat) };
  if (total.calories > MEAL_LIMITS.calories || Math.max(total.protein, total.carbs, total.fat) > MEAL_LIMITS.grams) return null;
  return {
    id: attempt.entryId,
    totalCalories: total.calories,
    totalProtein: total.protein,
    totalCarbs: total.carbs,
    totalFat: total.fat,
    foodItems: [{ name: title, ...total }],
    // Typed by a person, not estimated from a photo.
    userEdited: true,
    loggedAt: now.toISOString(),
  };
}
