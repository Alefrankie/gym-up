import 'fake-indexeddb/auto';
import type { RoutineExerciseDto, UpsertSetRequest } from '@gym-up/contracts';
import { beforeEach, expect, it, vi } from 'vitest';

const { api, server } = vi.hoisted(() => ({ api: vi.fn(), server: { lostAnswers: false } }));
vi.mock('../api/client', async () => ({ ...(await import('../api/errors')), api }));
import { NetworkError } from '../api/errors';
import { idb } from './idb';
import { sync } from './sync.svelte';
import type { WorkoutSnapshot } from './workout-session';
import { WorkoutView } from './workout-view.svelte';

const exercise: RoutineExerciseDto = { id: 'r', exerciseId: 'press', exerciseName: 'Press', muscleGroup: 'chest', targetSets: 4, targetReps: 10, exerciseOrder: 0 };

/** Sets on the server as "number.drop" → reps, with the API's own rules: one row per position, a removal shifts. */
let sets: Map<string, number>;
const lost = new Set<string>();

beforeEach(async () => {
  await idb.clear('outbox');
  await idb.clear('failed');
  await sync.refresh();
  sets = new Map();
  lost.clear();
  server.lostAnswers = false;
  api.mockReset().mockImplementation(async (path: string, options: { method?: string; body?: UpsertSetRequest }) => {
    if (options.method === 'PUT') sets.set(`${options.body!.setNumber}.${options.body!.dropIndex}`, options.body!.completed ? options.body!.reps : 0);
    if (options.method === 'DELETE') {
      const [, number, drop] = path.match(/press\/(\d+)(?:\?drop=(\d+))?$/)!;
      const at = (k: string) => k.split('.').map(Number) as [number, number];
      const next = new Map<string, number>();
      for (const [k, reps] of sets) {
        const [n, d] = at(k);
        if (drop ? n === +number! && d === +drop : n === +number!) continue;
        if (drop) next.set(n === +number! && d > +drop ? `${n}.${d - 1}` : k, reps);
        else next.set(n > +number! ? `${n - 1}.${d}` : k, reps);
      }
      sets = next;
    }
    // The change arrived, but on a weak signal its answer did not: the same command is sent again.
    const id = JSON.stringify([path, options.method, options.body]);
    if (server.lostAnswers && !lost.has(id)) {
      lost.add(id);
      throw new NetworkError();
    }
  });
});

async function sent() {
  await vi.waitFor(async () => {
    await sync.kick(true);
    expect(await sync.outbox.pendingCount()).toBe(0);
  });
  return Object.fromEntries([...sets].sort());
}

async function logged(rows: WorkoutSnapshot['rows']) {
  const view = new WorkoutView('w');
  view.snap = { workoutId: 'w', routineDayId: 'day', dayName: 'Training', exercises: [exercise], rows, status: 'in_progress', unit: 'kg', startedAt: 0 };
  for (const [k, r] of Object.entries(rows)) {
    if (r.completed) sets.set(`${k.split(':')[1]}.0`, r.reps);
    r.drops?.forEach((d, i) => sets.set(`${k.split(':')[1]}.${i + 1}`, d.reps));
  }
  return view;
}
const row = (reps: number, completed = true) => ({ id: `s${reps}`, reps, weight: 50, completed });

it.each([false, true])('removing a set keeps the others (answers lost: %s)', async (lostAnswers) => {
  const view = await logged({ 'press:1': row(11), 'press:2': row(12), 'press:3': row(13), 'press:4': row(14) });
  server.lostAnswers = lostAnswers;
  await view.removeSet(exercise, 2);
  expect(await sent()).toEqual({ '1.0': 11, '2.0': 13, '3.0': 14 });
});

it.each([false, true])('removing a set not done yet keeps the ones done after it (answers lost: %s)', async (lostAnswers) => {
  const view = await logged({ 'press:1': row(11), 'press:2': row(12, false), 'press:3': row(13), 'press:4': row(14, false) });
  server.lostAnswers = lostAnswers;
  await view.removeSet(exercise, 2);
  const left = await sent();
  expect(left['1.0']).toBe(11);
  expect(left['2.0']).toBe(13);
  expect(left['3.0'] ?? 0).toBe(0);
});

it.each([false, true])('removing a drop keeps the later ones (answers lost: %s)', async (lostAnswers) => {
  const drop = (reps: number) => ({ id: `d${reps}`, reps, weight: 40, completed: true });
  const view = await logged({ 'press:1': { ...row(11), type: 'drop', drops: [drop(8), drop(7), drop(6)] } });
  server.lostAnswers = lostAnswers;
  await view.removeDrop(exercise, 1, 0);
  expect(await sent()).toEqual({ '1.0': 11, '1.1': 7, '1.2': 6 });
});
