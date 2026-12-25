import { describe, expect, it } from 'vitest';
import type { LibraryExerciseDto } from '@gym-up/contracts';
import { similarExercises } from './similar-exercises';

const ex = (name: string, primaryMuscle: string, equipment: string, extra: Partial<LibraryExerciseDto> = {}) =>
  ({ id: name, name, primaryMuscle, secondaryMuscles: [], equipment, exerciseType: 'weight_reps', styles: [], isUnilateral: false, isFavorite: false, ...extra }) as LibraryExerciseDto;

const press = ex('Leg Press', 'quadriceps', 'machine', { secondaryMuscles: ['glutes'] });
const ALL = [
  press,
  ex('Narrow Stance Leg Press', 'quadriceps', 'machine', { secondaryMuscles: ['glutes'] }),
  ex('Wide Stance Leg Press', 'quadriceps', 'machine', { secondaryMuscles: ['glutes'] }),
  ex('Squat', 'quadriceps', 'barbell', { secondaryMuscles: ['glutes'] }),
  ex('Lunges', 'quadriceps', 'dumbbell', { secondaryMuscles: ['glutes'] }),
  ex('Quad Stretch', 'quadriceps', 'bodyweight'),
  ex('Bench Press', 'chest', 'barbell'),
];
const names = (list: LibraryExerciseDto[]) => list.map((e) => e.name);

describe('what can stand in for an exercise', () => {
  it('is the same muscle or movement, never itself, a stretch or something unrelated', () => {
    const out = names(similarExercises(ALL, press));
    expect(out).toContain('Squat');
    expect(out).toContain('Lunges');
    for (const no of ['Leg Press', 'Quad Stretch', 'Bench Press']) expect(out).not.toContain(no);
  });

  it('offers one variant on the same machine before the other equipment, and the rest last', () => {
    const out = names(similarExercises(ALL, press));
    expect(out.slice(0, 3).filter((n) => /Leg Press/.test(n))).toHaveLength(1);
    expect(out.at(-1)).toMatch(/Leg Press/);
  });

  it('leaves out what the list already has and prefers what the person does', () => {
    const known = ALL.map((e) => (e.name === 'Lunges' ? { ...e, isFavorite: true } : e));
    const out = names(similarExercises(known, press, new Set(['Narrow Stance Leg Press', 'Wide Stance Leg Press'])));
    expect(out).toEqual(['Lunges', 'Squat']);
  });
});
