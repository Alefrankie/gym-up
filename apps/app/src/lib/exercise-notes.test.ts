import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NetworkError } from './api/errors';
import { clearCache } from './offline/cache';
import { sync } from './offline/sync.svelte';
import { loadExerciseNote, saveExerciseNote } from './exercise-notes';

const api = vi.hoisted(() => vi.fn());
vi.mock('./api/client', async (real) => ({ ...(await real<object>()), api }));

const sent: unknown[] = [];

beforeEach(async () => {
  sent.length = 0;
  await clearCache();
  api.mockReset();
  vi.spyOn(sync, 'enqueue').mockImplementation(async (c) => void sent.push(c));
});

describe('exercise notes (offline-first)', () => {
  it('saves a trimmed note locally, queues sync, and reads it back offline', async () => {
    const saved = await saveExerciseNote('lat-pulldown', '  Asiento 3 · agarre neutro  ');
    expect(saved).toBe('Asiento 3 · agarre neutro');
    expect(sent).toEqual([{ type: 'set-exercise-note', exerciseId: 'lat-pulldown', note: 'Asiento 3 · agarre neutro' }]);

    api.mockRejectedValue(new NetworkError());
    const cached = await loadExerciseNote('lat-pulldown');
    expect(cached).toBe('Asiento 3 · agarre neutro');
  });

  it('clears the note when saved empty', async () => {
    await saveExerciseNote('bench', 'Agarre ancho');
    const cleared = await saveExerciseNote('bench', '   ');
    expect(cleared).toBeNull();
    api.mockRejectedValue(new NetworkError());
    expect(await loadExerciseNote('bench')).toBeNull();
  });
});
