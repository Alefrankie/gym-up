import { and, asc, eq, isNotNull, or, sql, type SQL, type Column } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { contains, everyWord } from '@/lib/db/search';
import { exercises, favoriteExercises, workoutEntries, workouts, type Exercise } from '@db/schema';
import {
  ExerciseLibraryRepository,
  ExerciseNotFoundError,
  type ExerciseFilter,
  type ExercisePatch,
  type NewCustomExercise,
} from '../../domain/exercise-library.repository';

/** A JSON list of slugs holds this one. Not LIKE: D1 refuses a pattern longer than 50 bytes. */
const listed = (column: Column, slug: string): SQL => sql`instr(${column}, ${JSON.stringify(slug)}) > 0`;

export class SqliteExerciseLibraryRepository implements ExerciseLibraryRepository {
  constructor(private readonly db: Db) {}

  async list(filter: ExerciseFilter): Promise<Exercise[]> {
    const conditions: (SQL | undefined)[] = [];
    if (filter.mine) {
      conditions.push(eq(exercises.ownerId, filter.userId), isNotNull(exercises.ownerId));
    } else {
      conditions.push(eq(exercises.isArchived, false));
    }
    if (filter.q) conditions.push(everyWord(filter.q, (word) => contains(exercises.name, word)));
    if (filter.muscle) {
      conditions.push(
        or(eq(exercises.muscleGroup, filter.muscle), listed(exercises.secondaryMuscles, filter.muscle)),
      );
    }
    if (filter.equipment) conditions.push(eq(exercises.equipment, filter.equipment));
    // `styles` is a JSON array of slugs, so the quotes keep "calisthenics" from matching a longer slug.
    if (filter.style) conditions.push(listed(exercises.styles, filter.style));
    return this.db
      .select()
      .from(exercises)
      .where(and(...conditions))
      .orderBy(asc(exercises.name));
  }

  async favorites(userId: string): Promise<Set<string>> {
    const rows = await this.db
      .select({ exerciseId: favoriteExercises.exerciseId })
      .from(favoriteExercises)
      .where(eq(favoriteExercises.userId, userId));
    return new Set(rows.map((r) => r.exerciseId));
  }

  async setFavorite(userId: string, exerciseId: string, favorite: boolean): Promise<void> {
    if (favorite) {
      await this.db.insert(favoriteExercises).values({ userId, exerciseId, createdAt: Date.now() }).onConflictDoNothing();
    } else {
      await this.db
        .delete(favoriteExercises)
        .where(and(eq(favoriteExercises.userId, userId), eq(favoriteExercises.exerciseId, exerciseId)));
    }
  }

  async lastUsed(userId: string): Promise<Map<string, Date>> {
    const rows = await this.db
      .select({ exerciseId: workoutEntries.exerciseId, last: sql<number>`max(${workouts.workoutDate})` })
      .from(workoutEntries)
      .innerJoin(workouts, eq(workouts.id, workoutEntries.workoutId))
      .where(and(eq(workouts.userId, userId), eq(workoutEntries.completed, true)))
      .groupBy(workoutEntries.exerciseId);
    // workout_date is stored as epoch milliseconds (drizzle `timestamp_ms` mode).
    return new Map(rows.map((r) => [r.exerciseId, new Date(Number(r.last))]));
  }

  async findById(id: string): Promise<Exercise | undefined> {
    const rows = await this.db.select().from(exercises).where(eq(exercises.id, id)).limit(1);
    return rows[0];
  }

  async findByName(name: string): Promise<Exercise | undefined> {
    const rows = await this.db
      .select()
      .from(exercises)
      .where(sql`lower(${exercises.name}) = lower(${name})`)
      .limit(1);
    return rows[0];
  }

  async create(input: NewCustomExercise): Promise<Exercise> {
    const rows = await this.db
      .insert(exercises)
      .values({
        id: input.id,
        ownerId: input.ownerId,
        name: input.name,
        muscleGroup: input.muscleGroup,
        secondaryMuscles: JSON.stringify(input.secondaryMuscles),
        equipment: input.equipment,
        exerciseType: input.exerciseType,
        styles: JSON.stringify(input.styles),
        isUnilateral: input.isUnilateral,
        instructions: input.instructions,
        videoUrl: input.videoUrl,
        createdAt: Date.now(),
      })
      .returning();
    return rows[0]!;
  }

  async update(id: string, patch: ExercisePatch): Promise<Exercise> {
    const set: Partial<typeof exercises.$inferInsert> = {};
    if (patch.name !== undefined) set.name = patch.name;
    if (patch.muscleGroup !== undefined) set.muscleGroup = patch.muscleGroup;
    if (patch.secondaryMuscles !== undefined) set.secondaryMuscles = JSON.stringify(patch.secondaryMuscles);
    if (patch.equipment !== undefined) set.equipment = patch.equipment;
    if (patch.exerciseType !== undefined) set.exerciseType = patch.exerciseType;
    if (patch.styles !== undefined) set.styles = JSON.stringify(patch.styles);
    if (patch.isUnilateral !== undefined) set.isUnilateral = patch.isUnilateral;
    if (patch.instructions !== undefined) set.instructions = patch.instructions;
    if (patch.videoUrl !== undefined) set.videoUrl = patch.videoUrl;
    if (patch.isArchived !== undefined) set.isArchived = patch.isArchived;
    const rows = await this.db.update(exercises).set(set).where(eq(exercises.id, id)).returning();
    if (!rows[0]) throw new ExerciseNotFoundError(id);
    return rows[0];
  }
}
