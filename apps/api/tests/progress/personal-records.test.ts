import { describe, expect, it } from 'vitest';
import { computeRecords, e1rm, type RecordCandidate } from '@/lib/contexts/progress/domain/personal-records';

const set = (weight: number, reps: number, day: string, extra: Partial<RecordCandidate> = {}): RecordCandidate => ({
  exerciseId: 'bench', name: 'Bench Press', muscleGroup: 'chest', equipment: 'barbell', weight, reps, repsRight: null, firstDone: new Date(`${day}T10:00:00Z`), ...extra,
});

describe('computeRecords', () => {
  it('keeps the heaviest set, and the one with more reps between equal weights', () => {
    expect(computeRecords([set(80, 5, '2026-11-01'), set(80, 6, '2026-11-08'), set(60, 12, '2026-12-01')])).toMatchObject([{ weight: 80, reps: 6, date: '2026-11-08', improved: true }]);
  });

  it('does not call the first day of an exercise an improvement', () => {
    expect(computeRecords([set(60, 8, '2026-11-01'), set(80, 5, '2026-11-01')])).toMatchObject([{ weight: 80, improved: false }]);
  });

  it('estimates the one-rep max from the best set for it, even when another is heavier', () => {
    const [r] = computeRecords([set(100, 1, '2026-11-01'), set(90, 8, '2026-11-08')]);
    expect(r).toMatchObject({ weight: 100, reps: 1 });
    expect(r!.e1rm).toBeCloseTo(114);
  });

  it('counts the weaker side of a unilateral set and ignores a set without reps', () => {
    expect(computeRecords([set(20, 10, '2026-11-01', { repsRight: 8 }), set(30, 5, '2026-11-02', { repsRight: 0 })])).toMatchObject([{ weight: 20, reps: 8 }]);
  });

  it('without added weight the record is the most reps, with nothing to estimate', () => {
    expect(computeRecords([set(0, 9, '2026-11-01'), set(0, 12, '2026-11-02')])).toMatchObject([{ weight: 0, reps: 12, e1rm: null }]);
  });

  it('lists the most recent record first', () => {
    const list = computeRecords([set(80, 5, '2026-11-01'), set(120, 5, '2026-12-01', { exerciseId: 'squat', name: 'Squat' })]);
    expect(list.map((r) => r.exerciseId)).toEqual(['squat', 'bench']);
  });
});

it('estimates nothing above 12 reps', () => {
  expect(e1rm(50, 13)).toBeNull();
  expect(e1rm(50, 1)).toBe(50);
});

it('ranks an exercise done by time by its longest set, above old sets noted in reps', () => {
  const plank = (seconds: number | null, reps: number, day: string, weight = 0) => set(weight, reps, day, { durationSeconds: seconds });
  expect(computeRecords([plank(null, 60, '2026-11-01'), plank(45, 1, '2026-11-08'), plank(90, 1, '2026-11-15')])).toMatchObject([{ seconds: 90, reps: 1, date: '2026-11-15', e1rm: null }]);
  // Holding ten kilos is a better mark than a longer hold without them.
  expect(computeRecords([plank(90, 1, '2026-11-01'), plank(40, 1, '2026-11-08', 10)])).toMatchObject([{ weight: 10, seconds: 40 }]);
});
