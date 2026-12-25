import { ConflictException, Controller, Get, HttpCode, Inject, Param, Post, Query, UseGuards } from '@nestjs/common';
import {
  dateRangeSchema,
  type CalendarDayDto,
  type ChartPointDto,
  type ExerciseDto,
  type PersonalRecordDto,
  type StreakDto,
} from '@gym-up/contracts';
import type { User } from '@/lib/contexts/auth/auth.types';
import { CalculateStreakUseCase } from '@/lib/contexts/progress/application/calculate-streak.use-case';
import { FreezeStreakUseCase, StreakFreezeNotAllowedError } from '@/lib/contexts/progress/application/freeze-streak.use-case';
import { GetCalendarDataUseCase } from '@/lib/contexts/progress/application/get-calendar-data.use-case';
import { GetExerciseHistoryUseCase } from '@/lib/contexts/progress/application/get-exercise-history.use-case';
import { GetExerciseListUseCase } from '@/lib/contexts/progress/application/get-exercise-list.use-case';
import { GetPersonalRecordsUseCase } from '@/lib/contexts/progress/application/get-personal-records.use-case';
import { AuthGuard, CurrentUser } from '../common/auth.guard';
import { TimeZone } from '../common/time-zone';
import { ZodValidationPipe } from '../common/zod-validation.pipe';

@Controller('progress')
@UseGuards(AuthGuard)
export class ProgressController {
  constructor(
    @Inject(GetExerciseListUseCase) private readonly exerciseList: GetExerciseListUseCase,
    @Inject(GetExerciseHistoryUseCase) private readonly history: GetExerciseHistoryUseCase,
    @Inject(CalculateStreakUseCase) private readonly streak: CalculateStreakUseCase,
    @Inject(GetCalendarDataUseCase) private readonly calendar: GetCalendarDataUseCase,
    @Inject(FreezeStreakUseCase) private readonly freeze: FreezeStreakUseCase,
    @Inject(GetPersonalRecordsUseCase) private readonly personalRecords: GetPersonalRecordsUseCase,
  ) {}

  /** Exercises the user has logged at least once. */
  @Get('exercises')
  async exercises(@CurrentUser() user: User): Promise<ExerciseDto[]> {
    const list = await this.exerciseList.execute({ userId: user.id });
    return list.map((e) => ({ id: e.id, name: e.name, muscleGroup: e.muscleGroup }));
  }

  @Get('exercises/:id/history')
  async exerciseHistory(
    @CurrentUser() user: User,
    @TimeZone() timeZone: string,
    @Param('id') exerciseId: string,
    @Query('range', new ZodValidationPipe(dateRangeSchema.default('30d'))) range: '7d' | '30d' | 'all',
  ): Promise<ChartPointDto[]> {
    return this.history.execute({ userId: user.id, exerciseId, range, timeZone });
  }

  /** The best set of each exercise, most recent record first (DR-0020). */
  @Get('records')
  async records(@CurrentUser() user: User, @TimeZone() timeZone: string): Promise<PersonalRecordDto[]> {
    return this.personalRecords.execute({ userId: user.id, timeZone });
  }

  @Get('streak')
  async currentStreak(@CurrentUser() user: User, @TimeZone() timeZone: string): Promise<StreakDto> {
    return this.streak.execute({ userId: user.id, timeZone });
  }

  /** Freeze yesterday's missed training day (1 per week). 409 when not allowed. Per DR-0032. */
  @Post('streak/freeze')
  @HttpCode(200)
  async freezeStreak(@CurrentUser() user: User, @TimeZone() timeZone: string): Promise<StreakDto> {
    try {
      return await this.freeze.execute({ userId: user.id, timeZone });
    } catch (e) {
      if (e instanceof StreakFreezeNotAllowedError) throw new ConflictException({ message: e.message, code: e.name });
      throw e;
    }
  }

  @Get('calendar')
  async calendarDays(@CurrentUser() user: User, @TimeZone() timeZone: string, @Query('days') days?: string): Promise<CalendarDayDto[]> {
    // 28 by default; the year heatmap asks for up to 53 weeks.
    const n = Number.parseInt(days ?? '', 10);
    return this.calendar.execute({ userId: user.id, timeZone, days: Number.isFinite(n) ? Math.min(371, Math.max(1, n)) : undefined });
  }
}
