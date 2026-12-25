import { and, asc, desc, eq, getTableColumns, inArray, lt, ne, notInArray, sql } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { compareSets } from '@/lib/shared/set-mark';
import { isOneOf, readTogether, writeTogether } from '@/lib/db/write';
import {
  exercises,
  profiles,
  routineDays,
  routineDayWeekdays,
  routineExercises,
  routines,
  workoutEntries,
  workouts,
  type Routine,
} from '@db/schema';
import {
  InvalidProgramError,
  ProgramRepository,
  type LastPerformance,
  type NewProgram,
  type NewProgramRoutine,
  type ProgramStats,
  type ProgramTree,
} from '../../domain/program.repository';

/** Drizzle may wrap the database error: the reason is then in `cause`. */
function isForeignKeyError(err: unknown): boolean {
  for (let e = err; e instanceof Error; e = e.cause) if (/FOREIGN KEY/i.test(e.message)) return true;
  return false;
}

export class SqliteProgramRepository implements ProgramRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<Routine | undefined> {
    const rows = await this.db.select().from(routines).where(eq(routines.id, id)).limit(1);
    return rows[0];
  }

  listTemplates(): Promise<Routine[]> {
    return this.db
      .select()
      .from(routines)
      .where(and(eq(routines.isTemplate, true), eq(routines.isArchived, false)))
      .orderBy(asc(routines.daysPerWeek), asc(routines.name));
  }

  listByOwner(ownerId: string): Promise<Routine[]> {
    return this.db
      .select()
      .from(routines)
      .where(and(eq(routines.ownerId, ownerId), eq(routines.isArchived, false)))
      .orderBy(desc(routines.updatedAt));
  }

  async countByOwner(ownerId: string): Promise<number> {
    const rows = await this.db
      .select({ n: sql<number>`count(*)` })
      .from(routines)
      .where(and(eq(routines.ownerId, ownerId), eq(routines.isArchived, false)));
    return Number(rows[0]?.n ?? 0);
  }

  async routineCounts(programIds: string[]): Promise<Map<string, number>> {
    if (programIds.length === 0) return new Map();
    const rows = await this.db
      .select({ id: routineDays.routineId, n: sql<number>`count(*)` })
      .from(routineDays)
      .where(inArray(routineDays.routineId, programIds))
      .groupBy(routineDays.routineId);
    return new Map(rows.map((r) => [r.id, Number(r.n)]));
  }

  async programStats(programIds: string[]): Promise<Map<string, ProgramStats>> {
    if (programIds.length === 0) return new Map();
    const rows = await this.db
      .select({ id: routineDays.routineId, sets: routineExercises.targetSets, muscle: exercises.muscleGroup })
      .from(routineExercises)
      .innerJoin(routineDays, eq(routineDays.id, routineExercises.routineDayId))
      .innerJoin(exercises, eq(exercises.id, routineExercises.exerciseId))
      .where(inArray(routineDays.routineId, programIds));
    const acc = new Map<string, { exerciseCount: number; setCount: number; byMuscle: Map<string, number> }>();
    for (const r of rows) {
      const a = acc.get(r.id) ?? { exerciseCount: 0, setCount: 0, byMuscle: new Map() };
      a.exerciseCount += 1;
      a.setCount += r.sets;
      a.byMuscle.set(r.muscle, (a.byMuscle.get(r.muscle) ?? 0) + r.sets);
      acc.set(r.id, a);
    }
    return new Map(
      [...acc].map(([id, a]) => [
        id,
        { exerciseCount: a.exerciseCount, setCount: a.setCount, muscles: [...a.byMuscle].sort((x, y) => y[1] - x[1]).map(([m]) => m).slice(0, 4) },
      ]),
    );
  }

  async findTree(programId: string): Promise<ProgramTree | undefined> {
    // One trip, each part found by program: the home screen waits for this.
    const [[program], days, weekdayRows, slots, used] = await readTogether(this.db, [
      this.db.select().from(routines).where(eq(routines.id, programId)).limit(1),
      this.db.select().from(routineDays).where(eq(routineDays.routineId, programId)).orderBy(asc(routineDays.dayNumber)),
      this.db
        .select({ routineDayId: routineDayWeekdays.routineDayId, weekday: routineDayWeekdays.weekday })
        .from(routineDayWeekdays)
        .innerJoin(routineDays, eq(routineDayWeekdays.routineDayId, routineDays.id))
        .where(eq(routineDays.routineId, programId)),
      this.db
        .select(getTableColumns(routineExercises))
        .from(routineExercises)
        .innerJoin(routineDays, eq(routineExercises.routineDayId, routineDays.id))
        .where(eq(routineDays.routineId, programId))
        .orderBy(asc(routineExercises.exerciseOrder)),
      this.db.select().from(exercises).where(
        inArray(
          exercises.id,
          this.db
            .select({ id: routineExercises.exerciseId })
            .from(routineExercises)
            .innerJoin(routineDays, eq(routineExercises.routineDayId, routineDays.id))
            .where(eq(routineDays.routineId, programId)),
        ),
      ),
    ]);
    if (!program) return undefined;
    const exerciseOf = new Map(used.map((e) => [e.id, e]));
    return {
      program,
      routines: days.map((day) => ({
        day,
        weekdays: weekdayRows.filter((r) => r.routineDayId === day.id).map((r) => r.weekday).sort((a, b) => a - b),
        slots: slots.filter((s) => s.routineDayId === day.id).map((s) => ({ ...s, exercise: exerciseOf.get(s.exerciseId)! })),
      })),
    };
  }

  async findTemplateByType(type: 'hombre' | 'mujer'): Promise<Routine | undefined> {
    const rows = await this.db
      .select()
      .from(routines)
      .where(and(eq(routines.isTemplate, true), eq(routines.type, type)))
      .limit(1);
    return rows[0];
  }

  async exerciseIdsThatExist(ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const rows = await this.db
      .select({ id: exercises.id })
      .from(exercises)
      .where(and(isOneOf(exercises.id, [...new Set(ids)]), eq(exercises.isArchived, false)));
    return new Set(rows.map((r) => r.id));
  }

  async createProgram(input: NewProgram): Promise<Routine> {
    const now = Date.now();
    const rows = await this.db
      .insert(routines)
      .values({
        id: input.id,
        ownerId: input.ownerId,
        name: input.name,
        type: input.type,
        description: input.description,
        sourceTemplateId: input.sourceTemplateId,
        level: input.level,
        goal: input.goal,
        isTemplate: false,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return rows[0]!;
  }

  async updateProgram(
    id: string,
    patch: { name: string; description: string | null; daysPerWeek: number },
  ): Promise<void> {
    await this.db
      .update(routines)
      .set({ name: patch.name, description: patch.description, daysPerWeek: patch.daysPerWeek, updatedAt: Date.now() })
      .where(eq(routines.id, id));
  }

  /**
   * Everything is written together: a failed save leaves the program as it was, and a retry of the same PUT
   * converges to the same state (ADR-025).
   */
  async replaceRoutines(programId: string, input: NewProgramRoutine[]): Promise<void> {
    const keepIds = input.map((r) => r.id);
    await this.refuseIdsOfOtherPrograms(programId, keepIds, input.flatMap((r) => r.slots.map((s) => s.id)));
    const writes = [
      this.db.delete(routineDays).where(and(eq(routineDays.routineId, programId), notInArray(routineDays.id, keepIds))),
      ...input.flatMap((r, i) => this.routineWrites(programId, r, i + 1)),
    ];
    try {
      await writeTogether(this.db, writes);
    } catch (err) {
      if (isForeignKeyError(err)) throw new InvalidProgramError('A routine that already has workouts cannot be removed');
      throw err;
    }
  }

  /** The ids come from the client. The writes below address days by id alone, so one of another program must stop here. */
  private async refuseIdsOfOtherPrograms(programId: string, dayIds: string[], slotIds: string[]): Promise<void> {
    const [days, slots] = await Promise.all([
      this.db
        .select({ id: routineDays.id })
        .from(routineDays)
        .where(and(isOneOf(routineDays.id, dayIds), ne(routineDays.routineId, programId)))
        .limit(1),
      this.db
        .select({ id: routineExercises.id })
        .from(routineExercises)
        .innerJoin(routineDays, eq(routineExercises.routineDayId, routineDays.id))
        .where(and(isOneOf(routineExercises.id, slotIds), ne(routineDays.routineId, programId)))
        .limit(1),
    ]);
    if (days.length + slots.length > 0) throw new InvalidProgramError('A routine or exercise id belongs to another program');
  }

  private routineWrites(programId: string, r: NewProgramRoutine, dayNumber: number) {
    const day = { dayNumber, dayName: r.name, focus: r.focus, notes: r.notes, weekday: r.weekdays[0] ?? null };
    const slotIds = r.slots.map((s) => s.id);
    return [
      this.db.delete(routineDayWeekdays).where(eq(routineDayWeekdays.routineDayId, r.id)),
      this.db
        .insert(routineDays)
        .values({ id: r.id, routineId: programId, ...day })
        .onConflictDoUpdate({ target: routineDays.id, set: day, setWhere: eq(routineDays.routineId, programId) }),
      ...r.weekdays.map((weekday) => this.db.insert(routineDayWeekdays).values({ routineDayId: r.id, weekday }).onConflictDoNothing()),
      this.db
        .delete(routineExercises)
        .where(and(eq(routineExercises.routineDayId, r.id), notInArray(routineExercises.id, slotIds))),
      ...r.slots.map((s, j) => {
        const values = {
          routineDayId: r.id,
          exerciseId: s.exerciseId,
          targetSets: s.targetSets,
          targetReps: s.targetReps,
          targetRepsMin: s.targetReps,
          targetRepsMax: s.targetReps,
          warmupSets: s.warmupSets,
          restSeconds: s.restSeconds,
          notes: s.notes,
          setPlan: s.setPlan,
          exerciseOrder: j + 1,
        };
        return this.db
          .insert(routineExercises)
          .values({ id: s.id, ...values })
          .onConflictDoUpdate({ target: routineExercises.id, set: values, setWhere: eq(routineExercises.routineDayId, r.id) });
      }),
    ];
  }

  async archive(id: string): Promise<void> {
    await this.db.update(routines).set({ isArchived: true, updatedAt: Date.now() }).where(eq(routines.id, id));
  }

  async findProgramIdOfRoutine(routineDayId: string): Promise<string | undefined> {
    const rows = await this.db.select({ id: routineDays.routineId }).from(routineDays).where(eq(routineDays.id, routineDayId)).limit(1);
    return rows[0]?.id;
  }

  async getActiveProgramId(userId: string): Promise<string | null> {
    const rows = await this.db
      .select({ id: profiles.activeProgramId })
      .from(profiles)
      .where(eq(profiles.id, userId))
      .limit(1);
    return rows[0]?.id ?? null;
  }

  async setActiveProgram(userId: string, programId: string | null): Promise<void> {
    await this.db.update(profiles).set({ activeProgramId: programId }).where(eq(profiles.id, userId));
  }

  async lastPerformance(userId: string, exerciseIds: string[], before: Date): Promise<Map<string, LastPerformance>> {
    const result = new Map<string, LastPerformance>();
    if (exerciseIds.length === 0) return result;
    const rows = await this.db
      .select({
        exerciseId: workoutEntries.exerciseId,
        weight: workoutEntries.weight,
        reps: workoutEntries.reps,
        repsRight: workoutEntries.repsRight,
        durationSeconds: workoutEntries.durationSeconds,
        distanceM: workoutEntries.distanceM,
        setNumber: workoutEntries.setNumber,
        setType: workoutEntries.setType,
        dropIndex: workoutEntries.dropIndex,
        workoutId: workouts.id,
        date: workouts.workoutDate,
      })
      .from(workoutEntries)
      .innerJoin(workouts, eq(workoutEntries.workoutId, workouts.id))
      .where(
        and(
          eq(workouts.userId, userId),
          eq(workoutEntries.completed, true),
          isOneOf(workoutEntries.exerciseId, exerciseIds),
          lt(workouts.workoutDate, before),
        ),
      )
      .orderBy(desc(workouts.workoutDate), workoutEntries.setNumber);
    // Rows are newest first: the first workout seen for an exercise is its last session.
    // Warm-ups say nothing about strength, so they count neither for the last best nor for the record.
    // The drops after a drop set's first weight (DR-0033) are lighter by design and would shift the
    // set-by-set numbers the next session starts from.
    const sessionOf = new Map<string, string>();
    const records = new Map<string, LastPerformance['record']>();
    // A unilateral set (DR-0040) counts as strong as its weaker side.
    for (const raw of rows) {
      const r = raw.repsRight === null ? raw : { ...raw, reps: Math.min(raw.reps, raw.repsRight) };
      if (r.setType === 'warmup' || r.dropIndex > 0) continue;
      const mark = { weight: r.weight, reps: r.reps, ...(r.durationSeconds === null ? {} : { seconds: r.durationSeconds }), ...(r.distanceM === null ? {} : { distanceM: r.distanceM }) };
      const beats = (b: { weight: number; reps: number; seconds?: number }) => compareSets(r, { ...b, durationSeconds: b.seconds }) > 0;
      const rec = records.get(r.exerciseId);
      if (!rec || beats(rec)) {
        records.set(r.exerciseId, { ...mark, date: r.date.toISOString() });
      }
      const seen = sessionOf.get(r.exerciseId);
      if (seen && seen !== r.workoutId) continue;
      sessionOf.set(r.exerciseId, r.workoutId);
      const best = result.get(r.exerciseId);
      if (!best) {
        result.set(r.exerciseId, { ...mark, date: r.date.toISOString(), sets: [mark], record: records.get(r.exerciseId)! });
        continue;
      }
      best.sets.push(mark);
      // Whole: a better set without a distance must not keep the distance of the one before.
      if (beats(best)) Object.assign(best, { distanceM: undefined }, mark);
    }
    for (const [id, last] of result) last.record = records.get(id) ?? last.record;
    return result;
  }

  async lastWorkoutDayNumber(userId: string, programId: string): Promise<number | null> {
    const rows = await this.db
      .select({ dayNumber: routineDays.dayNumber })
      .from(workouts)
      .innerJoin(routineDays, eq(workouts.routineDayId, routineDays.id))
      .where(and(eq(workouts.userId, userId), eq(routineDays.routineId, programId), eq(workouts.status, 'completed')))
      .orderBy(desc(workouts.workoutDate))
      .limit(1);
    return rows[0]?.dayNumber ?? null;
  }
}
