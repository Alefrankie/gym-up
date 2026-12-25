import type { Exercise } from '@db/schema';
import { isUniqueError } from '@/lib/shared/sqlite-errors';
import {
  ExerciseNameTakenError,
  ExerciseNotFoundError,
  ExerciseOwnershipError,
  type ExerciseFilter,
  type ExerciseLibraryRepository,
  type ExercisePatch,
} from '../domain/exercise-library.repository';

export interface CustomExerciseInput {
  name: string;
  muscleGroup: string;
  secondaryMuscles: string[];
  equipment: string;
  exerciseType: string;
  styles?: string[];
  isUnilateral?: boolean;
  instructions?: string | null;
  videoUrl?: string | null;
}

/** Names are unique across system and custom exercises, case-insensitively (the table keeps `name` UNIQUE). */
async function assertNameFree(repo: ExerciseLibraryRepository, name: string, exceptId?: string): Promise<void> {
  const clash = await repo.findByName(name);
  if (clash && clash.id !== exceptId) throw new ExerciseNameTakenError(name);
}

export class ListExercisesUseCase {
  constructor(private readonly repo: ExerciseLibraryRepository) {}
  execute(filter: ExerciseFilter): Promise<Exercise[]> {
    return this.repo.list(filter);
  }
}

/** What the picker leads with (DR-0041): the profile's starred exercises and when each was last logged. */
export class GetExerciseUsageUseCase {
  constructor(private readonly repo: ExerciseLibraryRepository) {}
  async execute(userId: string): Promise<{ favorites: Set<string>; lastUsed: Map<string, Date> }> {
    const [favorites, lastUsed] = await Promise.all([this.repo.favorites(userId), this.repo.lastUsed(userId)]);
    return { favorites, lastUsed };
  }
}

/** Star or unstar any visible exercise; idempotent so an offline replay is safe (ADR-025). */
export class SetFavoriteExerciseUseCase {
  constructor(private readonly repo: ExerciseLibraryRepository) {}
  async execute(userId: string, exerciseId: string, favorite: boolean): Promise<void> {
    const row = await this.repo.findById(exerciseId);
    if (!row) throw new ExerciseNotFoundError(exerciseId);
    if (row.ownerId !== null && row.ownerId !== userId) throw new ExerciseNotFoundError(exerciseId);
    await this.repo.setFavorite(userId, exerciseId, favorite);
  }
}

export class GetExerciseUseCase {
  constructor(private readonly repo: ExerciseLibraryRepository) {}
  async execute(id: string): Promise<Exercise> {
    const row = await this.repo.findById(id);
    if (!row) throw new ExerciseNotFoundError(id);
    return row;
  }
}

export class CreateCustomExerciseUseCase {
  constructor(private readonly repo: ExerciseLibraryRepository) {}
  async execute(userId: string, id: string, input: CustomExerciseInput): Promise<Exercise> {
    // Replaying an offline create (ADR-025): same id and owner returns the stored row.
    const existing = await this.repo.findById(id);
    if (existing) {
      if (existing.ownerId !== userId) throw new ExerciseOwnershipError();
      return existing;
    }
    await assertNameFree(this.repo, input.name);
    const created = this.repo.create({
      id,
      ownerId: userId,
      name: input.name,
      muscleGroup: input.muscleGroup,
      secondaryMuscles: input.secondaryMuscles,
      equipment: input.equipment,
      exerciseType: input.exerciseType,
      styles: input.styles ?? [],
      isUnilateral: input.isUnilateral ?? false,
      instructions: input.instructions ?? null,
      videoUrl: input.videoUrl ?? null,
    });
    return created.catch(async (err: unknown) => {
      if (!isUniqueError(err)) throw err;
      // The same create arrived twice at once, or someone took the name since the check above.
      const winner = await this.repo.findById(id);
      if (winner?.ownerId === userId) return winner;
      throw new ExerciseNameTakenError(input.name);
    });
  }
}

export class UpdateCustomExerciseUseCase {
  constructor(private readonly repo: ExerciseLibraryRepository) {}
  async execute(userId: string, id: string, patch: ExercisePatch): Promise<Exercise> {
    const row = await this.repo.findById(id);
    if (!row) throw new ExerciseNotFoundError(id);
    if (row.ownerId !== userId) throw new ExerciseOwnershipError();
    if (patch.name !== undefined) await assertNameFree(this.repo, patch.name, id);
    return this.repo.update(id, patch).catch((err: unknown) => {
      throw patch.name !== undefined && isUniqueError(err, 'exercises.name') ? new ExerciseNameTakenError(patch.name) : err;
    });
  }
}

/** Custom exercises are never hard-deleted: workouts and routines keep referencing them (ADR-017). */
export class ArchiveCustomExerciseUseCase {
  constructor(private readonly repo: ExerciseLibraryRepository) {}
  async execute(userId: string, id: string): Promise<void> {
    const row = await this.repo.findById(id);
    if (!row) throw new ExerciseNotFoundError(id);
    if (row.ownerId !== userId) throw new ExerciseOwnershipError();
    await this.repo.update(id, { isArchived: true });
  }
}
