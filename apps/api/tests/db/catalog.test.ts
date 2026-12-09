// The system exercise catalog: valid taxonomy, unique names, and a Spanish name for every exercise.

import { describe, expect, it } from 'vitest';
import { EQUIPMENT, EXERCISE_NAMES_ES, EXERCISE_TYPES, MUSCLE_GROUPS } from '@gym-up/contracts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXERCISE_CATALOG, PHASE_2_EXERCISES } from '../../db/catalog';
import { EXTRA_INSTRUCTIONS_ES } from '../../db/instructions-es';
import { UNILATERAL } from '../../db/catalog-unilateral';
import { PATTERNS, movementFor } from '../../../app/src/lib/movement';

describe('exercise catalog', () => {
  it('has a few hundred exercises with unique names', () => {
    expect(EXERCISE_CATALOG.length).toBeGreaterThanOrEqual(300);
    const names = EXERCISE_CATALOG.map((e) => e.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });

  it('uses only the shared taxonomy', () => {
    for (const e of EXERCISE_CATALOG) {
      expect(MUSCLE_GROUPS, e.name).toContain(e.primary);
      for (const m of e.secondary) expect(MUSCLE_GROUPS, e.name).toContain(m);
      expect(EQUIPMENT, e.name).toContain(e.equipment);
      expect(EXERCISE_TYPES, e.name).toContain(e.type);
      expect(e.name.length, e.name).toBeLessThanOrEqual(60);
    }
  });

  it('flags the unilateral exercises, and migration 0030 backfills the same list (DR-0040)', () => {
    const flagged = new Set(EXERCISE_CATALOG.filter((e) => e.unilateral).map((e) => e.name));
    for (const name of UNILATERAL) expect(flagged.has(name), name).toBe(true);
    // Phase 2 exercises carry their own flag and reach older databases through 0031, not 0030.
    const phase2 = new Set(PHASE_2_EXERCISES.map((e) => e.name));
    expect([...flagged].filter((n) => !phase2.has(n)).sort()).toEqual([...UNILATERAL].sort());
    const sql = readFileSync(join(__dirname, '../../db/migrations/0030_unilateral.sql'), 'utf8');
    const inList = sql.slice(sql.indexOf('IN ('));
    const backfilled = [...inList.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(backfilled.sort()).toEqual([...UNILATERAL].sort());
  });

  it('has Spanish instructions for every exercise, as numbered steps (DR-0041)', () => {
    expect(EXERCISE_CATALOG.filter((e) => !e.instructions).map((e) => e.name)).toEqual([]);
    for (const e of EXERCISE_CATALOG) expect(e.instructions, e.name).toMatch(/^1\. /);
  });

  it('gives every system exercise an animated movement figure (DR-0041)', () => {
    const missing = EXERCISE_CATALOG.filter((e) => !movementFor(e.name, { primary: e.primary, equipment: e.equipment }));
    expect(missing.map((e) => e.name)).toEqual([]);
    for (const e of EXERCISE_CATALOG) {
      const m = movementFor(e.name, { primary: e.primary, equipment: e.equipment })!;
      expect(PATTERNS[m.pattern], `${e.name} -> ${m.pattern}`).toBeDefined();
    }
  });

  it('puts each mobility drill in the mobility collection', () => {
    expect(EXERCISE_CATALOG.filter((e) => e.styles?.includes('mobility')).length).toBeGreaterThanOrEqual(15);
  });

  it('ships phase 2 to older databases through migrations 0031 and 0032, matching the sources', () => {
    const read = (f: string) => readFileSync(join(__dirname, '../../db/migrations', f), 'utf8');
    const inserted = [...read('0031_more_exercises.sql').matchAll(/SELECT lower\(hex\(randomblob\(16\)\)\), '((?:[^']|'')+)'/g)].map((m) => m[1]!.replaceAll("''", "'"));
    expect(inserted.sort()).toEqual(PHASE_2_EXERCISES.map((e) => e.name).sort());
    const updated = [...read('0032_extra_instructions.sql').matchAll(/AND `name` = '((?:[^']|'')+)' AND/g)].map((m) => m[1]!.replaceAll("''", "'"));
    expect(updated.sort()).toEqual(Object.keys(EXTRA_INSTRUCTIONS_ES).sort());
  });

  it('has a Spanish name for every exercise and no orphan translations', () => {
    const catalog = new Set(EXERCISE_CATALOG.map((e) => e.name));
    expect(EXERCISE_CATALOG.filter((e) => !EXERCISE_NAMES_ES[e.name]).map((e) => e.name)).toEqual([]);
    expect(Object.keys(EXERCISE_NAMES_ES).filter((n) => !catalog.has(n))).toEqual([]);
  });
});
