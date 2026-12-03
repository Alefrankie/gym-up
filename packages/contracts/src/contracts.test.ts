import { describe, expect, it } from 'vitest';
import {
  coachTextProblems,
  EXERCISE_NAMES_ES,
  EXERCISE_NAMES_PT,
  exerciseNameFor,
  registerRequestSchema,
  startWorkoutRequestSchema,
  studioCustomLineRequestSchema,
  upsertSetRequestSchema,
} from './index';

describe('contracts', () => {
  it('rejects a short password on register', () => {
    const r = registerRequestSchema.safeParse({
      email: 'a@b.co',
      password: 'short',
      displayName: 'A',
      routineType: 'hombre',
    });
    expect(r.success).toBe(false);
  });

  it('defaults weightUnit to kg on register', () => {
    const r = registerRequestSchema.parse({
      email: 'a@b.co',
      password: 'longenough',
      displayName: 'A',
      routineType: 'mujer',
    });
    expect(r.weightUnit).toBe('kg');
  });

  it('requires a client-generated uuid for sets (idempotent upsert)', () => {
    const base = { exerciseId: 'e1', setNumber: 1, reps: 10, weight: 50, weightUnit: 'kg' };
    expect(upsertSetRequestSchema.safeParse({ ...base, id: 'not-a-uuid' }).success).toBe(false);
    expect(upsertSetRequestSchema.safeParse({ ...base, id: crypto.randomUUID() }).success).toBe(true);
  });

  it('start workout needs a uuid id', () => {
    expect(startWorkoutRequestSchema.safeParse({ id: 'x', routineDayId: 'd1' }).success).toBe(false);
  });

  it('keeps pt-PT exercise names in 1-to-1 parity with es', () => {
    const esKeys = Object.keys(EXERCISE_NAMES_ES).sort();
    const ptKeys = Object.keys(EXERCISE_NAMES_PT).sort();
    expect(ptKeys).toEqual(esKeys);
    expect(exerciseNameFor('Bench Press', 'pt')).toBe('Supino plano');
    expect(exerciseNameFor('Treadmill', 'pt')).toBe('Passadeira');
    expect(exerciseNameFor('Bench Press', 'es')).toBe('Press de banca');
    expect(exerciseNameFor('Bench Press', 'en')).toBe('Bench Press');
    expect(exerciseNameFor('My Custom Lift', 'pt')).toBe('My Custom Lift');
  });

  it('allows gymrat studio lines in es and pt, and rejects en', () => {
    const base = { tone: 'gymrat' as const, event: 'setDone' as const, textM: 'Bora caralho.' };
    expect(studioCustomLineRequestSchema.safeParse({ ...base, locale: 'es' }).success).toBe(true);
    expect(studioCustomLineRequestSchema.safeParse({ ...base, locale: 'pt' }).success).toBe(true);
    expect(studioCustomLineRequestSchema.safeParse({ ...base, locale: 'en' }).success).toBe(false);
  });

  it('enforces pt-PT coach content rules', () => {
    expect(coachTextProblems('Bora caralho, mais uma.', 'gymrat')).toEqual([]);
    expect(coachTextProblems('Bora caralho, mais uma.', 'normal').some((p) => p.kind === 'swearing')).toBe(true);
    expect(coachTextProblems('Foda-se, que série.', 'flower').some((p) => p.kind === 'swearing')).toBe(true);
    expect(coachTextProblems('Treina mesmo com dor.', 'gymrat').some((p) => p.kind === 'blocked')).toBe(true);
    expect(coachTextProblems('Não importa a lesão.', 'gymrat').some((p) => p.kind === 'blocked')).toBe(true);
    expect(coachTextProblems('Mexe essa coxa no agachamento.', 'normal')).toEqual([]);
  });
});
