import type { LibraryExerciseDto, LibraryExerciseListResponse } from '@gym-up/contracts';
import { updateCached } from './offline/cache';
import { sync } from './offline/sync.svelte';

/**
 * Star or unstar an exercise (DR-0041). The cached library and detail change first, so the picker shows it at
 * once and offline; the outbox carries it to the server (idempotent PUT, last tap wins).
 */
export async function setFavorite(exerciseId: string, favorite: boolean): Promise<void> {
  await updateCached<LibraryExerciseListResponse>('/exercises', (d) => ({
    ...d,
    items: d.items.map((e) => (e.id === exerciseId ? { ...e, isFavorite: favorite } : e)),
  }));
  await updateCached<LibraryExerciseDto>(`/exercises/${exerciseId}`, (e) => ({ ...e, isFavorite: favorite }));
  await sync.enqueue({ type: 'favorite-exercise', exerciseId, favorite });
}
