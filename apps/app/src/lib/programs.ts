import { PROGRAM_LIMITS, programDetailDtoSchema, type ProgramDetailDto, type SaveProgramRequest } from '@gym-up/contracts';
import { api } from '#lib/api/client';

type Routines = ProgramDetailDto['routines'];

/** Clones a routine day right after the original with fresh ids and cleared weekdays; returns null if at the limit. */
export function duplicateRoutineDay(routines: Routines, source: Routines[number], copyName: string): Routines | null {
  if (routines.length >= PROGRAM_LIMITS.routines) return null;
  const idx = routines.findIndex((r) => r.id === source.id);
  if (idx < 0) return null;
  const clone: Routines[number] = {
    ...source,
    id: crypto.randomUUID(),
    name: copyName.trim().slice(0, 60),
    weekday: null,
    weekdays: [],
    exercises: source.exercises.map((e) => ({
      ...e,
      id: crypto.randomUUID(),
      secondaryMuscles: e.secondaryMuscles ? [...e.secondaryMuscles] : e.secondaryMuscles,
      sets: e.sets ? e.sets.map((s) => ({ ...s })) : e.sets,
    })),
  };
  const next = [...routines.slice(0, idx + 1), clone, ...routines.slice(idx + 1)];
  return next.map((r, i) => ({ ...r, dayNumber: i + 1 }));
}

/** Rebuilds the full `PUT /programs/:id` body from a loaded program, with some parts replaced. */
export function saveBody(
  detail: ProgramDetailDto,
  patch: { name?: string; routines?: ProgramDetailDto['routines'] } = {},
): SaveProgramRequest {
  return {
    name: patch.name ?? detail.name,
    description: detail.description,
    routines: (patch.routines ?? detail.routines).map((r) => ({
      id: r.id,
      name: r.name,
      focus: r.focus,
      notes: r.notes,
      weekday: (r.weekdays ?? (r.weekday == null ? [] : [r.weekday]))[0] ?? null,
      weekdays: r.weekdays ?? (r.weekday === null || r.weekday === undefined ? [] : [r.weekday]),
      exercises: r.exercises.map((e) => ({
        id: e.id,
        exerciseId: e.exerciseId,
        targetSets: e.targetSets,
        targetReps: e.targetReps,
        warmupSets: e.warmupSets,
        restSeconds: e.restSeconds,
        notes: e.notes,
        sets: e.sets ?? null,
      })),
    })),
  };
}

/**
 * What to save when the program may have changed on another device since it was opened. Saving replaces the whole
 * program, so days not touched here are taken as they are on the server: added, edited or removed over there. A day
 * edited on both keeps the edit made here.
 */
export function mergeProgram(base: ProgramDetailDto, mine: { name?: string; routines: Routines }, server: ProgramDetailDto): SaveProgramRequest {
  const text = (r: Routines[number]) => JSON.stringify(saveBody(base, { routines: [r] }).routines);
  const before = new Map(base.routines.map((r) => [r.id, r]));
  const here = new Map(mine.routines.map((r) => [r.id, r]));
  const there = new Map(server.routines.map((r) => [r.id, r]));

  const merged = new Map<string, Routines[number]>();
  for (const r of mine.routines) {
    const old = before.get(r.id);
    if (!old || text(old) !== text(r)) merged.set(r.id, r);
    else if (there.has(r.id)) merged.set(r.id, there.get(r.id)!);
  }
  for (const r of server.routines) if (!before.has(r.id) && !merged.has(r.id)) merged.set(r.id, r);

  // The order changed here wins; otherwise the server's stands, with the days added here after it.
  const kept = base.routines.filter((r) => here.has(r.id)).map((r) => r.id);
  const reordered = kept.join() !== mine.routines.filter((r) => before.has(r.id)).map((r) => r.id).join();
  const order = new Set(reordered ? merged.keys() : [...there.keys(), ...merged.keys()]);
  const routines = [...order].flatMap((id) => merged.get(id) ?? []);
  return saveBody(server, { name: mine.name === undefined || mine.name === base.name ? server.name : mine.name, routines });
}

/** Saves the edits made here on top of the program as it is now on the server, not as it was when opened. */
export async function saveProgram(base: ProgramDetailDto, mine: { name?: string; routines: Routines }): Promise<ProgramDetailDto> {
  const path = `/programs/${base.id}`;
  const server = await api(path, { schema: programDetailDtoSchema });
  return api(path, { method: 'PUT', body: mergeProgram(base, mine, server), schema: programDetailDtoSchema });
}
