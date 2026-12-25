// src/lib/contexts/nutrition/application/log-meal.use-case.ts
//
// Saves an analyzed meal: the nutrition entry row plus, optionally, the meal photo in the object store.
// Idempotent by client-generated id (ADR-025): replaying the same request returns the stored entry.
// Replaces the filesystem-based SaveNutritionEntryUseCase (ADR-027).

import type { NutritionEntry } from '@db/schema';
import { PhotoStorage } from '@/lib/contexts/private-photos/domain/photo-storage';
import type { NutritionEntryRepository } from '../domain/nutrition-entry-repository';
import { ContentTypes, type FoodItem, type PhotoFormat } from '../domain/nutrition.types';

export interface LogMealInput {
  userId: string;
  id: string;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  foodItems: FoodItem[];
  userEdited: boolean;
  aiRawResponse?: Record<string, unknown> | null;
  image?: { bytes: Uint8Array; format: PhotoFormat };
  photoDate?: Date;
}

const OLDEST_MS = 60 * 86_400_000;

/** The moment a meal is dated. A phone clock ahead of the server, or a date no queue could explain, means now. */
export function mealMoment(loggedAt: string | undefined, now = new Date()): Date {
  return possibleMoment(loggedAt, now) ?? now;
}

/** The moment said, if a meal can be dated then. */
export function possibleMoment(loggedAt: string | undefined, now = new Date()): Date | undefined {
  const at = loggedAt ? Date.parse(loggedAt) : NaN;
  return at <= now.getTime() && at >= now.getTime() - OLDEST_MS ? new Date(at) : undefined;
}

export const mealKey = (userId: string, id: string, format: PhotoFormat) => `meals/${userId}/${id}.${format}`;

export function formatOfMealKey(storagePath: string): PhotoFormat | null {
  const ext = storagePath.split('.').pop() as PhotoFormat;
  return ext in ContentTypes ? ext : null;
}

export class LogMealUseCase {
  constructor(
    private readonly entries: NutritionEntryRepository,
    /** Null when no bucket is configured: the entry is saved without its photo. */
    private readonly storage: PhotoStorage | null,
  ) {}

  async execute(input: LogMealInput): Promise<{ entry: NutritionEntry; created: boolean }> {
    const existing = await this.entries.findById(input.id, input.userId);
    if (existing) return { entry: existing, created: false };

    const at = input.photoDate ?? new Date();
    let storagePath = '';
    if (input.image && this.storage) {
      storagePath = mealKey(input.userId, input.id, input.image.format);
      await this.storage.put(storagePath, input.image.bytes, ContentTypes[input.image.format]);
    }
    try {
      const entry = await this.entries.create(
        {
          id: input.id,
          userId: input.userId,
          storagePath,
          photoDate: at.getTime(),
          // The day's sum and the order of the list go by this one.
          createdAt: new Date(Math.floor(at.getTime() / 1000) * 1000),
          totalCalories: Math.round(input.totalCalories),
          totalProtein: Math.round(input.totalProtein),
          totalCarbs: Math.round(input.totalCarbs),
          totalFat: Math.round(input.totalFat),
          foodItems: input.foodItems,
          aiRawResponse: input.aiRawResponse ?? null,
          userEdited: input.userEdited,
        },
        input.userId,
      );
      return { entry, created: true };
    } catch (err) {
      // The same meal sent twice at once: the other request saved the row, and it uses this same object.
      // If that cannot be read, the object stays: the row may exist, and a retry with the same id settles it.
      const winner = await this.entries.findById(input.id, input.userId);
      if (winner?.storagePath === storagePath) return { entry: winner, created: false };
      if (storagePath && this.storage) await this.storage.delete(storagePath);
      throw err;
    }
  }
}
