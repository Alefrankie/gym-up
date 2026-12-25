import { dayKey } from '@/lib/shared/calendar-day';
import { compareSets } from '@/lib/shared/set-mark';

// src/lib/contexts/progress/domain/personal-records.ts
//
// A person's best set of each exercise, derived on demand (DR-0020). Pure: no I/O.

/** Sets of an exercise that share weight and reps, with the first day they were done. Warm-ups never get here. */
export interface RecordCandidate {
  exerciseId: string;
  name: string;
  muscleGroup: string;
  equipment: string | null;
  weight: number; // kg
  reps: number;
  /** Right-side reps of a unilateral set (DR-0040); null otherwise. */
  repsRight: number | null;
  /** Time in seconds of a set done by time; null/absent when it was counted in reps. */
  durationSeconds?: number | null;
  firstDone: Date;
}

export interface PersonalRecord {
  exerciseId: string;
  name: string;
  muscleGroup: string;
  equipment: string | null;
  weight: number; // kg
  reps: number;
  /** Time of the set in seconds, for an exercise done by time; null when it was counted in reps. */
  seconds: number | null;
  date: string; // YYYY-MM-DD, the first day it was reached
  /** Best estimated one-rep max over every set, in kg; null when no set allows an estimate. */
  e1rm: number | null;
  /** It beat an earlier mark; false the first day an exercise is done (DR-0020: the first exposure is no record). */
  improved: boolean;
}

/** Above this many reps the estimate is unreliable (DR-0020). */
const E1RM_MAX_REPS = 12;

/** Epley: weight × (1 + reps / 30); the weight itself for a single rep. */
export function e1rm(weight: number, reps: number): number | null {
  if (weight <= 0 || reps < 1 || reps > E1RM_MAX_REPS) return null;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

/**
 * The best set of each exercise: the heaviest, with more reps deciding between equal weights and the first day
 * between equal sets. A unilateral set is as strong as its weaker side. Most recent record first.
 */
export function computeRecords(sets: RecordCandidate[], timeZone?: string): PersonalRecord[] {
  const best = new Map<string, PersonalRecord>();
  const firstDay = new Map<string, string>();
  for (const s of sets) {
    const reps = s.repsRight === null ? s.reps : Math.min(s.reps, s.repsRight);
    if (reps < 1) continue;
    const date = dayKey(s.firstDone, timeZone);
    if (date < (firstDay.get(s.exerciseId) ?? '9')) firstDay.set(s.exerciseId, date);
    const seconds = s.durationSeconds ?? null;
    const estimate = seconds === null ? e1rm(s.weight, reps) : null;
    const current = best.get(s.exerciseId);
    const top = Math.max(estimate ?? 0, current?.e1rm ?? 0) || null;
    const order = current ? compareSets({ weight: s.weight, reps, durationSeconds: seconds }, { ...current, durationSeconds: current.seconds }) : 1;
    const beats = !current || order > 0 || (order === 0 && date < current.date);
    best.set(
      s.exerciseId,
      beats || !current
        ? { exerciseId: s.exerciseId, name: s.name, muscleGroup: s.muscleGroup, equipment: s.equipment, weight: s.weight, reps, seconds, date, e1rm: top, improved: false }
        : { ...current, e1rm: top },
    );
  }
  return [...best.values()].map((r) => ({ ...r, improved: r.date > firstDay.get(r.exerciseId)! })).sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
}
