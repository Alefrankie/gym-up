import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import {
  createExerciseRequestSchema,
  exerciseStyleSchema,
  setExerciseNoteRequestSchema,
  setFavoriteExerciseRequestSchema,
  updateExerciseRequestSchema,
  type CreateExerciseRequest,
  type ExerciseNoteDto,
  type LibraryExerciseDto,
  type LibraryExerciseListResponse,
  type SetExerciseNoteRequest,
  type SetFavoriteExerciseRequest,
  type UpdateExerciseRequest,
} from '@gym-up/contracts';
import { and, eq } from 'drizzle-orm';
import { exerciseNotes, type Exercise } from '@db/schema';
import type { Db } from '@/lib/db/client';
import type { User } from '@/lib/contexts/auth/auth.types';
import { DB } from '../tokens';
import {
  ArchiveCustomExerciseUseCase,
  CreateCustomExerciseUseCase,
  GetExerciseUsageUseCase,
  GetExerciseUseCase,
  ListExercisesUseCase,
  SetFavoriteExerciseUseCase,
  UpdateCustomExerciseUseCase,
} from '@/lib/contexts/exercise-library/application/exercise-library.use-cases';
import { AuthGuard, CurrentUser } from '../common/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';

const parseList = (raw: string): string[] => {
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? (v as string[]) : [];
  } catch {
    return [];
  }
};

export function toLibraryExerciseDto(e: Exercise, usage?: { favorites: Set<string>; lastUsed: Map<string, Date> }): LibraryExerciseDto {
  const secondary = parseList(e.secondaryMuscles);
  return {
    id: e.id,
    name: e.name,
    primaryMuscle: e.muscleGroup,
    secondaryMuscles: secondary,
    equipment: e.equipment,
    exerciseType: e.exerciseType,
    styles: parseList(e.styles),
    instructions: e.instructions,
    videoUrl: e.videoUrl,
    isCustom: e.ownerId !== null,
    ownerId: e.ownerId,
    isArchived: e.isArchived,
    isUnilateral: e.isUnilateral,
    isFavorite: usage?.favorites.has(e.id) ?? false,
    lastUsedAt: usage?.lastUsed.get(e.id)?.toISOString() ?? null,
  };
}

const toPatch = (b: UpdateExerciseRequest) => ({
  ...(b.name !== undefined && { name: b.name }),
  ...(b.primaryMuscle !== undefined && { muscleGroup: b.primaryMuscle }),
  ...(b.secondaryMuscles !== undefined && { secondaryMuscles: b.secondaryMuscles }),
  ...(b.equipment !== undefined && { equipment: b.equipment }),
  ...(b.exerciseType !== undefined && { exerciseType: b.exerciseType }),
  ...(b.styles !== undefined && { styles: b.styles }),
  ...(b.isUnilateral !== undefined && { isUnilateral: b.isUnilateral }),
  ...(b.instructions !== undefined && { instructions: b.instructions ?? null }),
  ...(b.videoUrl !== undefined && { videoUrl: b.videoUrl ?? null }),
});

@Controller('exercises')
@UseGuards(AuthGuard)
export class LibraryController {
  constructor(
    @Inject(ListExercisesUseCase) private readonly list: ListExercisesUseCase,
    @Inject(GetExerciseUseCase) private readonly get: GetExerciseUseCase,
    @Inject(CreateCustomExerciseUseCase) private readonly create: CreateCustomExerciseUseCase,
    @Inject(UpdateCustomExerciseUseCase) private readonly update: UpdateCustomExerciseUseCase,
    @Inject(ArchiveCustomExerciseUseCase) private readonly archive: ArchiveCustomExerciseUseCase,
    @Inject(GetExerciseUsageUseCase) private readonly usage: GetExerciseUsageUseCase,
    @Inject(SetFavoriteExerciseUseCase) private readonly favorite: SetFavoriteExerciseUseCase,
    @Inject(DB) private readonly db: Db,
  ) {}

  @Get()
  async index(
    @CurrentUser() user: User,
    @Query('q') q?: string,
    @Query('muscle') muscle?: string,
    @Query('equipment') equipment?: string,
    @Query('style') style?: string,
    @Query('mine') mine?: string,
  ): Promise<LibraryExerciseListResponse> {
    const usage = this.usage.execute(user.id);
    const rows = await this.list.execute({
      userId: user.id,
      q: q?.trim() || undefined,
      muscle: muscle || undefined,
      equipment: equipment || undefined,
      // Only a slug from the contracts enum: the repository builds a LIKE pattern, where `%` would be a wildcard.
      style: exerciseStyleSchema.safeParse(style).data,
      mine: mine === 'true' || mine === '1',
    });
    const u = await usage;
    return { items: rows.map((e) => toLibraryExerciseDto(e, u)) };
  }

  /** Star or unstar for the caller; replaying it (offline outbox) is harmless. */
  @Put(':id/favorite')
  @HttpCode(204)
  async star(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setFavoriteExerciseRequestSchema)) body: SetFavoriteExerciseRequest,
  ): Promise<void> {
    await this.favorite.execute(user.id, id, body.favorite);
  }

  /** Private per-user pinned note for an exercise (seat height, grip, pulley, cues). */
  @Get(':id/note')
  async getNote(@CurrentUser() user: User, @Param('id') id: string): Promise<ExerciseNoteDto> {
    const [row] = await this.db
      .select({ note: exerciseNotes.note })
      .from(exerciseNotes)
      .where(and(eq(exerciseNotes.userId, user.id), eq(exerciseNotes.exerciseId, id)))
      .limit(1);
    return { note: row?.note ?? null };
  }

  /** Saves or clears the caller's private note for an exercise. Idempotent for offline outbox replay. */
  @Put(':id/note')
  async setNote(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setExerciseNoteRequestSchema)) body: SetExerciseNoteRequest,
  ): Promise<ExerciseNoteDto> {
    if (!body.note) {
      await this.db.delete(exerciseNotes).where(and(eq(exerciseNotes.userId, user.id), eq(exerciseNotes.exerciseId, id)));
      return { note: null };
    }
    const now = Date.now();
    await this.db
      .insert(exerciseNotes)
      .values({ userId: user.id, exerciseId: id, note: body.note, updatedAt: now })
      .onConflictDoUpdate({
        target: [exerciseNotes.userId, exerciseNotes.exerciseId],
        set: { note: body.note, updatedAt: now },
      });
    return { note: body.note };
  }

  @Get(':id')
  async show(@CurrentUser() user: User, @Param('id') id: string): Promise<LibraryExerciseDto> {
    const [row, usage] = await Promise.all([this.get.execute(id), this.usage.execute(user.id)]);
    return toLibraryExerciseDto(row, usage);
  }

  /** Idempotent by the client `id`: replaying an offline create returns the stored exercise. */
  @Post()
  @HttpCode(200)
  async add(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(createExerciseRequestSchema)) body: CreateExerciseRequest,
  ): Promise<LibraryExerciseDto> {
    const row = await this.create.execute(user.id, body.id ?? crypto.randomUUID(), {
      name: body.name,
      muscleGroup: body.primaryMuscle,
      secondaryMuscles: body.secondaryMuscles,
      equipment: body.equipment,
      exerciseType: body.exerciseType,
      styles: body.styles,
      isUnilateral: body.isUnilateral,
      instructions: body.instructions,
      videoUrl: body.videoUrl,
    });
    return toLibraryExerciseDto(row);
  }

  @Patch(':id')
  async edit(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateExerciseRequestSchema)) body: UpdateExerciseRequest,
  ): Promise<LibraryExerciseDto> {
    return toLibraryExerciseDto(await this.update.execute(user.id, id, toPatch(body)));
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Param('id') id: string): Promise<void> {
    await this.archive.execute(user.id, id);
  }
}
