// src/lib/contexts/nutrition/infrastructure/sqlite/sqlite-nutrition-entry.repository.ts
//
// SQLite-backed implementation of NutritionEntryRepository.
// Per ADR-005: entries are private (owner-only).
// Per ADR-007 + ADR-011: implements, not extends.
// Per ADR-012: consumes the Drizzle `db` instance.
//
// Metadata only (ADR-027): the row holds the object key of the meal photo in `storagePath`; the bytes live in
// the object store (`PhotoStorage`). Nothing here touches a filesystem, so the class runs inside a Worker.

import { desc, eq, and, gte, lt } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import {
  nutritionEntries,
  type NutritionEntry,
  type NewNutritionEntry,
} from '@db/schema';
import {
  NutritionEntryOwnershipError,
} from '@/lib/contexts/nutrition/domain/nutrition-entry-repository';
import type { NutritionEntryCreateDTO, NutritionEntryUpdateDTO } from '@/lib/contexts/nutrition/domain/nutrition.types';

export class SqliteNutritionEntryRepository {
  constructor(private readonly db: Db) {}

  async findById(
    id: string,
    currentUserId: string,
  ): Promise<NutritionEntry | undefined> {
    const rows = await this.db
      .select()
      .from(nutritionEntries)
      .where(eq(nutritionEntries.id, id))
      .limit(1);
    const row = rows[0];
    if (!row) return undefined;
    if (row.userId !== currentUserId) {
      throw new NutritionEntryOwnershipError(id, currentUserId);
    }
    return row;
  }

  async findByUser(userId: string): Promise<NutritionEntry[]> {
    return this.db
      .select()
      .from(nutritionEntries)
      .where(eq(nutritionEntries.userId, userId))
      .orderBy(desc(nutritionEntries.createdAt));
  }

  async findByDateRange(
    userId: string,
    startMs: number,
    endMs: number,
  ): Promise<NutritionEntry[]> {
    return this.db
      .select()
      .from(nutritionEntries)
      .where(
        and(
          eq(nutritionEntries.userId, userId),
          gte(nutritionEntries.createdAt, new Date(startMs)),
          lt(nutritionEntries.createdAt, new Date(endMs)),
        ),
      )
      .orderBy(desc(nutritionEntries.createdAt));
  }

  async create(
    input: NutritionEntryCreateDTO,
    currentUserId: string,
  ): Promise<NutritionEntry> {
    // Defense in depth: enforce that the row's userId matches
    // the authenticated caller.
    if (input.userId !== currentUserId) {
      throw new NutritionEntryOwnershipError('(unsaved)', currentUserId);
    }

    const id = input.id ?? crypto.randomUUID();
    const storagePath = input.storagePath;
    const photoDateMs = input.photoDate;
    const createdAt = input.createdAt ?? new Date(Math.floor(Date.now() / 1000) * 1000);

    const rows = await this.db
      .insert(nutritionEntries)
      .values({
        id,
        userId: currentUserId,
        storagePath,
        photoDate: new Date(photoDateMs),
        totalCalories: input.totalCalories,
        totalProtein: input.totalProtein,
        totalCarbs: input.totalCarbs,
        totalFat: input.totalFat,
        foodItems: JSON.stringify(input.foodItems),
        aiRawResponse: input.aiRawResponse
          ? JSON.stringify(input.aiRawResponse)
          : null,
        userEdited: input.userEdited,
        createdAt,
      })
      .returning();

    return rows[0]!;
  }

  async update(id: string, input: NutritionEntryUpdateDTO, currentUserId: string): Promise<NutritionEntry | undefined> {
    if (!(await this.findById(id, currentUserId))) return undefined;
    const { foodItems, eatenAt, ...figures } = input;
    const rows = await this.db
      .update(nutritionEntries)
      .set({
        ...figures,
        foodItems: JSON.stringify(foodItems),
        userEdited: true,
        // The day's sum and the order of the list go by `createdAt`, in whole seconds.
        ...(eatenAt ? { photoDate: eatenAt, createdAt: new Date(Math.floor(eatenAt.getTime() / 1000) * 1000) } : {}),
      })
      .where(and(eq(nutritionEntries.id, id), eq(nutritionEntries.userId, currentUserId)))
      .returning();
    return rows[0];
  }

  async delete(id: string, currentUserId: string): Promise<void> {
    const entry = await this.findById(id, currentUserId);
    if (!entry) return;

    // The object is removed by the caller through PhotoStorage.

    // Remove DB row
    await this.db
      .delete(nutritionEntries)
      .where(eq(nutritionEntries.id, id));
  }
}
