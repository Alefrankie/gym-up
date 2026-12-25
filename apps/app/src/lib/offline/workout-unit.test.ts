import { expect, it } from 'vitest';
import type { WorkoutSnapshot } from './workout-session';
import { useUnit } from './workout-unit';

const snap = (unit: 'kg' | 'lbs', rows: object): WorkoutSnapshot => ({ workoutId: 'w', routineDayId: 'd', dayName: 'Push', exercises: [], status: 'in_progress', startedAt: 0, unit, rows: rows as never });

it('turns every weight of an open workout into the unit now chosen', () => {
  const s = snap('kg', {
    'a:1': { id: '1', type: 'warmup', weight: 20, suggested: 20, reps: 10, completed: false },
    'a:2': { id: '2', weight: 40, reps: 10, completed: true, drops: [{ id: 'x', weight: 30, reps: 8, completed: false }] },
    'a:3': { id: '3', weight: 0, reps: 10, completed: false },
  });
  expect(useUnit(s, 'lbs')).toBe(true);
  expect(s.unit).toBe('lbs');
  expect(s.rows['a:1']).toMatchObject({ weight: 44.1, suggested: 44.1 });
  expect(s.rows['a:2']).toMatchObject({ weight: 88.2, reps: 10, completed: true, drops: [{ weight: 66.1 }] });
  expect(s.rows['a:3']!.weight).toBe(0);
  expect(useUnit(s, 'lbs')).toBe(false);
  // Changing one's mind: the sets to do are round again.
  useUnit(s, 'kg');
  expect(s.rows['a:1']!.weight).toBe(20);
});

it('a set done in pounds keeps its exact weight', () => {
  const s = snap('lbs', { 'a:1': { id: '1', weight: 135, reps: 5, completed: true } });
  useUnit(s, 'kg');
  expect(s.rows['a:1']!.weight).toBe(61.235);
  useUnit(s, 'lbs');
  expect(s.rows['a:1']!.weight).toBe(135);
});
