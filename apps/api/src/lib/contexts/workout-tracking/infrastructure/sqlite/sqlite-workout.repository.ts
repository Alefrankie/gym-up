// src/lib/contexts/workout-tracking/infrastructure/sqlite/sqlite-workout.repository.ts
//
// SQLite-backed implementation of WorkoutRepository.
//
// Per ADR-004 (write-own / read-all): `update`, `delete`, and `addEntry`
// enforce that the workout's userId matches `currentUserId`. Reads
// (find*) do not filter.
// Per ADR-006: `addEntry` does NOT convert weight — callers (UI layer)
// pass kg already. The repo stores kg.
// Per ADR-007 + ADR-012: consumes the Drizzle `db` instance.
// Per ADR-011: `implements`, not `extends`.

import { and, asc, count, desc, eq, getTableColumns, gte, inArray, lt, sql } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import {
  exercises,
  routineDays,
  workoutEntries,
  workouts,
  type NewWorkout,
  type NewWorkoutEntry,
  type Workout,
  type WorkoutEntry,
} from '@db/schema';
import {
  WorkoutOwnershipError,
  WorkoutRepository,
  type WorkoutDetailEntry,
  type WorkoutEntryPatch,
  type WorkoutHistoryItem,
  type WorkoutUpdate,
} from '@/lib/contexts/workout-tracking/domain/workout.repository';
import { dayBounds } from '@/lib/shared/calendar-day';

/** The place of a set in a workout: exercise, number and drop. */
const sameSlot = (e: Pick<NewWorkoutEntry, 'workoutId' | 'exerciseId' | 'setNumber' | 'dropIndex'>) =>
  and(
    eq(workoutEntries.workoutId, e.workoutId),
    eq(workoutEntries.exerciseId, e.exerciseId),
    eq(workoutEntries.setNumber, e.setNumber),
    eq(workoutEntries.dropIndex, e.dropIndex ?? 0),
  );

export class SqliteWorkoutRepository implements WorkoutRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<Workout | undefined> {
    const rows = await this.db
      .select()
      .from(workouts)
      .where(eq(workouts.id, id))
      .limit(1);
    return rows[0];
  }

  async findAllByUserAndDate(userId: string, date: Date, timeZone?: string): Promise<Workout[]> {
    const { from: startOfDay, to: endOfDay } = dayBounds(date, timeZone);
    return this.db
      .select()
      .from(workouts)
      .where(and(eq(workouts.userId, userId), gte(workouts.workoutDate, startOfDay), lt(workouts.workoutDate, endOfDay)))
      .orderBy(desc(workouts.workoutDate));
  }

  async countCompletedBetween(userId: string, from: Date, to: Date): Promise<number> {
    const rows = await this.db
      .select({ n: count() })
      .from(workouts)
      .where(
        and(
          eq(workouts.userId, userId),
          eq(workouts.status, 'completed'),
          gte(workouts.workoutDate, from),
          lt(workouts.workoutDate, to),
        ),
      );
    return Number(rows[0]?.n ?? 0);
  }

  async findByUserAndDate(
    userId: string,
    date: Date,
    timeZone?: string,
  ): Promise<Workout | undefined> {
    // Match the full calendar day. `workout_date` is stored as
    // ms-since-epoch (Drizzle `timestamp_ms`).
    const { from: startOfDay, to: endOfDay } = dayBounds(date, timeZone);

    const rows = await this.db
      .select()
      .from(workouts)
      .where(
        and(
          eq(workouts.userId, userId),
          gte(workouts.workoutDate, startOfDay),
          lt(workouts.workoutDate, endOfDay),
        ),
      )
      .limit(1);
    return rows[0];
  }

  async findInProgressByUser(userId: string): Promise<Workout | undefined> {
    const rows = await this.db
      .select()
      .from(workouts)
      .where(
        and(eq(workouts.userId, userId), eq(workouts.status, 'in_progress')),
      )
      .limit(1);
    return rows[0];
  }

  async create(input: NewWorkout): Promise<Workout> {
    const rows = await this.db.insert(workouts).values(input).returning();
    const row = rows[0];
    if (!row) {
      throw new Error('Failed to insert workout: no row returned.');
    }
    return row;
  }

  async update(
    id: string,
    patch: WorkoutUpdate,
    currentUserId: string,
  ): Promise<Workout> {
    // Ownership guard: read first, then update atomically.
    // (A single UPDATE...WHERE userId=... would be cleaner but Drizzle's
    // returning() doesn't tell us whether the row existed vs. didn't
    // match the ownership filter — explicit check is clearer.)
    const existing = await this.findById(id);
    if (!existing) {
      throw new Error(`Workout not found: ${id}`);
    }
    if (existing.userId !== currentUserId) {
      throw new WorkoutOwnershipError(id, currentUserId);
    }

    const rows = await this.db
      .update(workouts)
      .set(patch)
      .where(eq(workouts.id, id))
      .returning();
    const row = rows[0];
    if (!row) {
      throw new Error(`Workout ${id} disappeared during update.`);
    }
    return row;
  }

  async delete(id: string, currentUserId: string): Promise<void> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new Error(`Workout not found: ${id}`);
    }
    if (existing.userId !== currentUserId) {
      throw new WorkoutOwnershipError(id, currentUserId);
    }
    await this.db.delete(workouts).where(eq(workouts.id, id));
  }

  async addEntry(
    workoutId: string,
    input: Omit<NewWorkoutEntry, 'workoutId'>,
    currentUserId: string,
  ): Promise<WorkoutEntry> {
    const workout = await this.findById(workoutId);
    if (!workout) {
      throw new Error(`Workout not found: ${workoutId}`);
    }
    if (workout.userId !== currentUserId) {
      throw new WorkoutOwnershipError(workoutId, currentUserId);
    }
    // Force the FK to the workout; ignore any workoutId in `input` to
    // prevent call-site injection.
    const row = await this.insertIfFree({ ...input, workoutId });
    if (row) return row;

    // A retry sent while the first try was still running can lose the place to it: the row is there already.
    const slot = { ...input, workoutId };
    const [taken] = await this.db.select().from(workoutEntries).where(sameSlot(slot)).limit(1);
    if (taken) {
      const { reps, repsRight, weight, completed, notes, setType, durationSeconds, distanceM } = input;
      return this.updateEntry(taken.id, { reps, repsRight, weight, completed, notes, setType, durationSeconds, distanceM, bodyWeightKgAtSet: taken.bodyWeightKgAtSet ?? input.bodyWeightKgAtSet }, currentUserId);
    }

    // Reordering can replay a client ID that still belongs to another slot.
    // Keep that row intact and give the new slot its own ID.
    const inserted = await this.insertIfFree({ ...slot, id: crypto.randomUUID() });
    if (!inserted) throw new Error('Failed to insert workout_entry: no row returned.');
    return inserted;
  }

  /**
   * Inserts the set unless its place, or its id, is already taken. The check and the insert are one statement, so
   * two requests at the same time cannot both write the same set.
   */
  private async insertIfFree(input: NewWorkoutEntry): Promise<WorkoutEntry | undefined> {
    const row: Record<string, unknown> = { id: crypto.randomUUID(), createdAt: new Date(), completed: false, weight: 0, setType: 'normal', dropIndex: 0, ...input };
    const values = Object.entries(getTableColumns(workoutEntries)).map(([key, column]) => (row[key] == null ? sql`null` : sql`${sql.param(row[key], column)}`));
    const [inserted] = await this.db
      .insert(workoutEntries)
      .select(sql`select ${sql.join(values, sql`, `)} where not exists (select 1 from ${workoutEntries} where ${sameSlot(input)})`)
      .onConflictDoNothing({ target: workoutEntries.id })
      .returning();
    return inserted;
  }

  async findEntries(workoutId: string): Promise<WorkoutEntry[]> {
    return this.db
      .select()
      .from(workoutEntries)
      .where(eq(workoutEntries.workoutId, workoutId))
      .orderBy(
        asc(workoutEntries.exerciseId),
        asc(workoutEntries.setNumber),
        asc(workoutEntries.dropIndex),
      );
  }

  async updateEntry(
    id: string,
    patch: WorkoutEntryPatch,
    currentUserId: string,
  ): Promise<WorkoutEntry> {
    // 1. Find the entry to get the workoutId for the ownership check.
    const entryRows = await this.db
      .select()
      .from(workoutEntries)
      .where(eq(workoutEntries.id, id))
      .limit(1);
    const existing = entryRows[0];
    if (!existing) {
      throw new Error(`Workout entry not found: ${id}`);
    }

    // 2. Verify ownership of the parent workout.
    const workout = await this.findById(existing.workoutId);
    if (!workout) {
      throw new Error(`Workout not found: ${existing.workoutId}`);
    }
    if (workout.userId !== currentUserId) {
      throw new WorkoutOwnershipError(existing.workoutId, currentUserId);
    }

    // 3. Apply the patch.
    const updatedRows = await this.db
      .update(workoutEntries)
      .set(patch)
      .where(eq(workoutEntries.id, id))
      .returning();
    const updated = updatedRows[0];
    if (!updated) {
      throw new Error(`Workout entry ${id} disappeared during update.`);
    }
    return updated;
  }

  async getHistoryByUser(
    userId: string,
    limit: number,
    offset: number,
  ): Promise<WorkoutHistoryItem[]> {
    // One query: JOIN routine_days for the day name, aggregate over
    // workout_entries for exercise count + total volume. Filters by
    // userId (read-own) and orders by workout_date DESC.
    //
    // Volume = Σ(reps × weight) for completed entries only — matches
    // workout-summary.astro per Q4 user decision.
    // The page is chosen first, so only its own sets are added up. The id settles workouts with the same date:
    // without it one could show on two pages and another on none.
    const page = this.db
      .select({ id: workouts.id })
      .from(workouts)
      .where(eq(workouts.userId, userId))
      .orderBy(desc(workouts.workoutDate), desc(workouts.id))
      .limit(limit)
      .offset(offset);
    const rows = await this.db
      .select({
        id: workouts.id,
        workoutDate: workouts.workoutDate,
        status: workouts.status,
        startedAt: workouts.startedAt,
        completedAt: workouts.completedAt,
        routineDayName: routineDays.dayName,
        exerciseCount: sql<number>`COUNT(DISTINCT ${workoutEntries.exerciseId})`,
        // A unilateral set counts both sides (DR-0040); bilateral and older rows keep reps × weight.
        totalVolume: sql<number>`COALESCE(SUM(CASE WHEN ${workoutEntries.completed} = 1 AND ${workoutEntries.setType} != 'warmup' AND ${workoutEntries.durationSeconds} IS NULL THEN (${workoutEntries.reps} + COALESCE(${workoutEntries.repsRight}, 0)) * ${workoutEntries.weight} ELSE 0 END), 0)`,
        totalReps: sql<number>`COALESCE(SUM(CASE WHEN ${workoutEntries.completed} = 1 AND ${workoutEntries.setType} != 'warmup' AND ${workoutEntries.durationSeconds} IS NULL THEN ${workoutEntries.reps} + COALESCE(${workoutEntries.repsRight}, 0) ELSE 0 END), 0)`,
        totalSeconds: sql<number>`COALESCE(SUM(CASE WHEN ${workoutEntries.completed} = 1 AND ${workoutEntries.setType} != 'warmup' THEN ${workoutEntries.durationSeconds} END), 0)`,
        warmupSets: sql<number>`COALESCE(SUM(CASE WHEN ${workoutEntries.completed} = 1 AND ${workoutEntries.setType} = 'warmup' THEN 1 ELSE 0 END), 0)`,
        dropSets: sql<number>`COALESCE(SUM(CASE WHEN ${workoutEntries.completed} = 1 AND ${workoutEntries.setType} = 'drop' AND ${workoutEntries.dropIndex} = 0 THEN 1 ELSE 0 END), 0)`,
        failureSets: sql<number>`COALESCE(SUM(CASE WHEN ${workoutEntries.completed} = 1 AND ${workoutEntries.setType} = 'failure' THEN 1 ELSE 0 END), 0)`,
      })
      .from(workouts)
      .innerJoin(routineDays, eq(routineDays.id, workouts.routineDayId))
      .leftJoin(
        workoutEntries,
        eq(workoutEntries.workoutId, workouts.id),
      )
      .where(inArray(workouts.id, page))
      .groupBy(workouts.id, routineDays.dayName)
      .orderBy(desc(workouts.workoutDate), desc(workouts.id));

    return rows.map((row) => ({
      id: row.id,
      workoutDate: row.workoutDate,
      routineDayName: row.routineDayName,
      exerciseCount: Number(row.exerciseCount),
      totalVolume: Number(row.totalVolume),
      totalReps: Number(row.totalReps),
      totalSeconds: Number(row.totalSeconds),
      warmupSets: Number(row.warmupSets),
      dropSets: Number(row.dropSets),
      failureSets: Number(row.failureSets),
      status: row.status,
      durationSeconds: row.completedAt && row.startedAt ? Math.max(0, Math.round((row.completedAt.getTime() - row.startedAt.getTime()) / 1000)) : null,
    }));
  }

  async getHistoryCountByUser(userId: string): Promise<number> {
    const rows = await this.db
      .select({ count: count() })
      .from(workouts)
      .where(eq(workouts.userId, userId));
    return rows[0]?.count ?? 0;
  }

  async getRoutineDayName(routineDayId: string): Promise<string | undefined> {
    const rows = await this.db.select({ name: routineDays.dayName }).from(routineDays).where(eq(routineDays.id, routineDayId)).limit(1);
    return rows[0]?.name;
  }

  async getEntriesWithExercises(
    workoutId: string,
  ): Promise<WorkoutDetailEntry[]> {
    // JOIN workout_entries with exercises to return denormalized rows
    // with exerciseName + muscleGroup. Ordered by (exercise_id, set_number)
    // — same as findEntries.
    const rows = await this.db
      .select({
        id: workoutEntries.id,
        exerciseId: workoutEntries.exerciseId,
        exerciseName: exercises.name,
        muscleGroup: exercises.muscleGroup,
        exerciseType: exercises.exerciseType,
        isUnilateral: exercises.isUnilateral,
        setNumber: workoutEntries.setNumber,
        reps: workoutEntries.reps,
        repsRight: workoutEntries.repsRight,
        weight: workoutEntries.weight,
        completed: workoutEntries.completed,
        notes: workoutEntries.notes,
        setType: workoutEntries.setType,
        dropIndex: workoutEntries.dropIndex,
        bodyWeightKgAtSet: workoutEntries.bodyWeightKgAtSet,
        durationSeconds: workoutEntries.durationSeconds,
        distanceM: workoutEntries.distanceM,
      })
      .from(workoutEntries)
      .innerJoin(exercises, eq(exercises.id, workoutEntries.exerciseId))
      .where(eq(workoutEntries.workoutId, workoutId))
      .orderBy(
        asc(workoutEntries.exerciseId),
        asc(workoutEntries.setNumber),
        asc(workoutEntries.dropIndex),
      );

    return rows.map((row) => ({
      id: row.id,
      exerciseId: row.exerciseId,
      exerciseName: row.exerciseName,
      muscleGroup: row.muscleGroup,
      exerciseType: row.exerciseType,
      isUnilateral: row.isUnilateral,
      setNumber: row.setNumber,
      reps: row.reps,
      repsRight: row.repsRight ?? null,
      weight: row.weight,
      completed: row.completed,
      notes: row.notes,
      setType: row.setType,
      dropIndex: row.dropIndex,
      bodyWeightKgAtSet: row.bodyWeightKgAtSet ?? null,
      durationSeconds: row.durationSeconds ?? null,
      distanceM: row.distanceM ?? null,
    }));
  }

  async getExerciseType(exerciseId: string): Promise<string | undefined> {
    const rows = await this.db
      .select({ exerciseType: exercises.exerciseType })
      .from(exercises)
      .where(eq(exercises.id, exerciseId))
      .limit(1);
    return rows[0]?.exerciseType;
  }

  async isUnilateral(exerciseId: string): Promise<boolean> {
    const rows = await this.db
      .select({ isUnilateral: exercises.isUnilateral })
      .from(exercises)
      .where(eq(exercises.id, exerciseId))
      .limit(1);
    return rows[0]?.isUnilateral ?? false;
  }
}
