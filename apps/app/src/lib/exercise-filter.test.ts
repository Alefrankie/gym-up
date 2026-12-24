import { describe, expect, it } from 'vitest';
import type { LibraryExerciseDto } from '@gym-up/contracts';
import { emptyFilter, filterExercises, firstRows, groupByMuscle, hasFilter, isOthers, recentExercises } from './exercise-filter';

const ex = (name: string, primaryMuscle: string, equipment: string, secondaryMuscles: string[] = []): LibraryExerciseDto => ({
  id: name,
  name,
  primaryMuscle,
  secondaryMuscles,
  equipment,
  exerciseType: 'weight_reps',
  styles: [],
  instructions: null,
  videoUrl: null,
  isCustom: false,
  ownerId: null,
  isArchived: false,
  isUnilateral: false,
  isFavorite: false,
});

const ALL = [
  ex('Bench Press', 'chest', 'barbell', ['triceps']),
  ex('Dumbbell Bench Press', 'chest', 'dumbbell'),
  ex('Squat', 'quadriceps', 'barbell', ['glutes']),
  ex('Bulgarian Squat', 'quadriceps', 'dumbbell'),
  ex('Hammer Curl', 'biceps', 'dumbbell'),
  ex('Lat Pulldown', 'lats', 'cable'),
  ex('Push Up', 'chest', 'bodyweight'),
  ex('Romanian Deadlift', 'hamstrings', 'barbell'),
  ex('My Weird Move', 'other', 'other'),
];

const names = (q: string, f = {}) => filterExercises(ALL, { ...emptyFilter(), ...f, q }).map((e) => e.name);

describe('exercise search', () => {
  it('finds exercises by their Spanish name and aliases', () => {
    expect(names('sentadilla')).toEqual(expect.arrayContaining(['Squat', 'Bulgarian Squat']));
    expect(names('press de banca')[0]).toBe('Bench Press');
    expect(names('lagartijas')).toEqual(['Push Up']);
    expect(names('jalon')).toEqual(['Lat Pulldown']);
    expect(names('rumano')).toEqual(['Romanian Deadlift']);
  });

  it('finds exercises by their Portuguese (pt-PT) name, muscles and equipment', () => {
    expect(names('agachamento')).toEqual(expect.arrayContaining(['Squat', 'Bulgarian Squat']));
    expect(names('agachamento búlgaro')[0]).toBe('Bulgarian Squat');
    expect(names('supino')[0]).toBe('Bench Press');
    expect(names('flexões')).toEqual(['Push Up']);
    expect(names('puxada')).toEqual(['Lat Pulldown']);
    expect(names('peso morto romeno')).toEqual(['Romanian Deadlift']);
    expect(names('peito halteres')).toEqual(['Dumbbell Bench Press']);
  });

  it('ignores accents and case', () => {
    expect(names('SENTADILLA BÚLGARA')[0]).toBe('Bulgarian Squat');
    expect(names('jalón')).toEqual(['Lat Pulldown']);
  });

  it('tolerates typos', () => {
    expect(names('sentadila')).toContain('Squat');
    expect(names('press banka')[0]).toBe('Bench Press');
    expect(names('hamer curl')).toEqual(['Hammer Curl']);
  });

  it('still finds English names and custom exercises', () => {
    expect(names('bench')).toEqual(['Bench Press', 'Dumbbell Bench Press']);
    expect(names('weird')).toEqual(['My Weird Move']);
  });

  it('understands muscles and equipment written as words', () => {
    expect(names('pecho')).toEqual(expect.arrayContaining(['Bench Press', 'Dumbbell Bench Press', 'Push Up']));
    expect(names('pecho mancuerna')).toEqual(['Dumbbell Bench Press']);
    expect(names('biceps')).toEqual(['Hammer Curl']);
  });

  it('ranks the closest name first', () => {
    expect(names('squat')[0]).toBe('Squat');
    expect(names('press banca')[0]).toBe('Bench Press');
  });

  it('keeps the muscle and equipment filters', () => {
    expect(names('', { muscle: 'glutes' })).toEqual(['Squat']);
    expect(names('press', { equipment: 'dumbbell' })).toEqual(['Dumbbell Bench Press']);
  });

  it('orders by the shown name when there is no query', () => {
    const shown = filterExercises(ALL.slice(0, 3), emptyFilter(), (e) => ({ 'Bench Press': 'Z', 'Dumbbell Bench Press': 'A', Squat: 'M' })[e.name]!);
    expect(shown.map((e) => e.name)).toEqual(['Dumbbell Bench Press', 'Squat', 'Bench Press']);
  });

  it('returns nothing for gibberish', () => {
    expect(names('xyzzy')).toEqual([]);
  });
});

it('tells another member\'s exercise from the catalog and from the own ones', () => {
  expect(isOthers({ ownerId: null }, 'me')).toBe(false);
  expect(isOthers({ ownerId: 'me' }, 'me')).toBe(false);
  expect(isOthers({ ownerId: 'ana' }, 'me')).toBe(true);
});

describe('grouping, favourites and recents (DR-0041)', () => {
  const list = [ex('Lat Pulldown', 'lats', 'cable'), ex('Bench Press', 'chest', 'barbell'), ex('Neck Curl', 'neck', 'other'), ex('Push Up', 'chest', 'bodyweight')];

  it('groups by primary muscle in chip order, unknown muscles last, keeping the order inside', () => {
    expect(groupByMuscle(list).map((g) => [g.muscle, g.items.map((e) => e.name)])).toEqual([
      ['chest', ['Bench Press', 'Push Up']],
      ['lats', ['Lat Pulldown']],
      ['neck', ['Neck Curl']],
    ]);
  });

  it('draws the first rows of a grouped list and keeps the whole count', () => {
    const cut = (rows: number) => firstRows(groupByMuscle(list), rows).map((g) => [g.muscle, g.drawn.length, g.items.length]);
    expect(cut(1)).toEqual([['chest', 1, 2]]);
    expect(cut(3)).toEqual([['chest', 2, 2], ['lats', 1, 1]]);
    expect(cut(99)).toHaveLength(3);
  });

  it('lists the last used exercises, newest first, up to the limit', () => {
    const used = list.map((e, i) => ({ ...e, lastUsedAt: i === 2 ? null : new Date(2026, 0, i + 1).toISOString() }));
    expect(recentExercises(used, 2).map((e) => e.name)).toEqual(['Push Up', 'Bench Press']);
  });

  it('knows when any filter is set', () => {
    expect(hasFilter(emptyFilter())).toBe(false);
    expect(hasFilter({ ...emptyFilter(), q: '  ' })).toBe(false);
    expect(hasFilter({ ...emptyFilter(), style: 'mobility' })).toBe(true);
  });
});
