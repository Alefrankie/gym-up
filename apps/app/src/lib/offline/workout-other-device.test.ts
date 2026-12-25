import 'fake-indexeddb/auto';
import type { RoutineExerciseDto } from '@gym-up/contracts';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('../api/client', async () => ({ ...(await import('../api/errors')), api }));
vi.mock('#lib/session', () => ({ session: { user: { weightUnit: 'kg' }, require: async () => true } }));
import { NetworkError } from '../api/errors';
import { idb } from './idb';
import { sync } from './sync.svelte';
import { loadSnapshot, saveSnapshot } from './workout-session';
import { WorkoutView } from './workout-view.svelte';

const planned = (exerciseId: string): RoutineExerciseDto => ({ id: `r-${exerciseId}`, exerciseId, exerciseName: exerciseId, muscleGroup: 'chest', targetSets: 3, targetReps: 10, exerciseOrder: 1 });
const entry = (exerciseId: string, setNumber: number) => ({
  id: `${exerciseId}-${setNumber}`, exerciseId, exerciseName: exerciseId, muscleGroup: 'chest', exerciseType: 'weight_reps', isUnilateral: false,
  setNumber, dropIndex: 0, reps: 8, repsRight: null, weight: 40, completed: true, notes: null, setType: 'normal', bodyWeightKgAtSet: null,
});
let routineAnswers = true;
let entries: ReturnType<typeof entry>[] = [];
let id = '';
let n = 0;
let view: WorkoutView;

beforeEach(async () => {
  id = `w${++n}`;
  routineAnswers = true;
  entries = [entry('press', 1), entry('curl', 1)];
  await idb.clear('outbox');
  await idb.clear('failed');
  await sync.refresh();
  api.mockReset().mockImplementation(async (path: string) => {
    if (path === `/workouts/${id}`)
      return {
        workout: { id, userId: 'u', routineDayId: `upper-${id}`, workoutDate: '2026-12-24T16:00:00.000Z', status: 'in_progress', startedAt: '2026-12-24T16:00:00.000Z', completedAt: null },
        routineDayName: 'Upper B',
        entries,
      };
    if (path === `/workouts/routine/upper-${id}` && routineAnswers)
      return { kind: 'workout_day', routineDay: { id: `upper-${id}`, dayNumber: 3, dayName: 'Upper B', focus: null }, exercises: [planned('press'), planned('row')], workoutStatus: 'not_started', existingWorkoutId: null, weightUnit: 'kg' };
    // Today is another routine: it says nothing about this workout.
    if (path === '/workouts/today')
      return { kind: 'workout_day', routineDay: { id: 'legs', dayNumber: 4, dayName: 'Legs', focus: null }, exercises: [planned('squat')], workoutStatus: 'not_started', existingWorkoutId: null, weightUnit: 'kg' };
    throw new NetworkError();
  });
  view = new WorkoutView(id);
});
afterEach(() => view.destroy());

const listed = () => view.snap!.exercises.map((e) => [e.exerciseId, view.setNumbers(e).length]);

it('a workout started yesterday on another device keeps its plan, and what was added to it', async () => {
  await view.init(() => {});
  expect(listed()).toEqual([['press', 3], ['row', 3], ['curl', 1]]);
  expect(view.snap!.exercises.at(-1)).toMatchObject({ targetSets: 1, targetReps: 8 });
  expect(view.row('press', 1)).toMatchObject({ completed: true, reps: 8 });
  expect(view.row('row', 1)?.completed).toBe(false);
});

it('without its routine shows what was done, and takes the plan the next time it is opened', async () => {
  routineAnswers = false;
  await view.init(() => {});
  expect(listed()).toEqual([['press', 1], ['curl', 1]]);
  view.destroy();

  routineAnswers = true;
  view = new WorkoutView(id);
  await view.init(() => {});
  expect(listed()).toEqual([['press', 3], ['row', 3], ['curl', 1]]);
});

it('a copy without its plan still opens with no signal', async () => {
  routineAnswers = false;
  await view.init(() => {});
  await saveSnapshot((await loadSnapshot(id))!);
  view.destroy();

  api.mockRejectedValue(new NetworkError());
  view = new WorkoutView(id);
  await view.init(() => {});
  expect(view.error).toBeNull();
  expect(listed()).toEqual([['press', 1], ['curl', 1]]);
});

it('an exercise added on the other device appears here; one removed here stays out', async () => {
  await view.init(() => {});
  await view.removeExercise('curl');
  view.destroy();

  entries = [...entries, entry('dips', 1), entry('dips', 2)];
  view = new WorkoutView(id);
  await view.init(() => {});
  await vi.waitFor(() => expect(listed()).toEqual([['press', 3], ['row', 3], ['dips', 2]]));
  expect(view.snap!.exercises.at(-1)!.targetSets).toBe(2);
});
