import { describe, expect, it } from 'vitest';
import { InMemoryPhotoStorage } from '@/lib/contexts/private-photos/infrastructure/in-memory-photo-storage';
import { StorePhotoUseCase } from '@/lib/contexts/private-photos/application/photos.use-cases';
import { LogMealUseCase } from '@/lib/contexts/nutrition/application/log-meal.use-case';

/** Rows by id, as the table behaves: the second insert of an id fails. */
class Rows {
  readonly byId = new Map<string, { id: string; userId: string; storagePath: string }>();
  async findById(id: string, userId: string) {
    const row = this.byId.get(id);
    if (row && row.userId !== userId) throw new Error('not yours');
    return row;
  }
  async create(row: { id: string; userId: string; storagePath: string }) {
    if (this.byId.has(row.id)) throw new Error('UNIQUE constraint failed');
    this.byId.set(row.id, row);
    return row;
  }
}

const bytes = new Uint8Array([1, 2, 3]);

describe('the same upload sent twice at once', () => {
  it('keeps the file of a progress photo', async () => {
    const rows = new Rows();
    const storage = new InMemoryPhotoStorage();
    const store = new StorePhotoUseCase(rows as never, storage);
    const send = () => store.execute({ userId: 'u', id: 'p', bytes, contentType: 'image/png' });

    const results = await Promise.all([send(), send()]);

    expect(results.map((r) => r.created).sort()).toEqual([false, true]);
    expect(await storage.get(rows.byId.get('p')!.storagePath)).toBeTruthy();
  });

  it('keeps the photo of a meal', async () => {
    const rows = new Rows();
    const storage = new InMemoryPhotoStorage();
    const log = new LogMealUseCase(rows as never, storage);
    const send = () =>
      log.execute({
        userId: 'u', id: 'm', totalCalories: 1, totalProtein: 1, totalCarbs: 1, totalFat: 1, foodItems: [], userEdited: false,
        image: { bytes, format: 'png' },
      });

    const results = await Promise.all([send(), send()]);

    expect(results.map((r) => r.created).sort()).toEqual([false, true]);
    expect(await storage.get(rows.byId.get('m')!.storagePath)).toBeTruthy();
  });

  it("removes the file when the id is another member's", async () => {
    const rows = new Rows();
    rows.byId.set('p', { id: 'p', userId: 'other', storagePath: 'photos/other/p.png' });
    const storage = new InMemoryPhotoStorage();

    await expect(new StorePhotoUseCase(rows as never, storage).execute({ userId: 'u', id: 'p', bytes, contentType: 'image/png' })).rejects.toThrow();

    expect(await storage.get('photos/u/p.png')).toBeFalsy();
  });
});
