// src/lib/contexts/nutrition/application/get-daily-calorie-summary.use-case.ts
//
// Use case: compute today's calorie summary (consumed vs goal).
//
// Per golden-rules: side-effect free read — no DB mutation.
// Per crew-learning: `now?: Date` in input DTO for testability.

import { dayBounds } from '@/lib/shared/calendar-day';
import type { NutritionEntryRepository } from '../domain/nutrition-entry-repository';
import type { NutritionGoalRepository } from '../domain/nutrition-goal-repository';
import type { DailySummary } from '../domain/nutrition.types';

export interface GetDailyCalorieSummaryInput {
  userId: string;
  /** Injected for deterministic tests. Production callers leave unset. */
  now?: Date;
  /** Whose "today" it is; UTC when absent. */
  timeZone?: string;
}

export class GetDailyCalorieSummaryUseCase {
  constructor(
    private readonly entryRepository: NutritionEntryRepository,
    private readonly goalRepository: NutritionGoalRepository,
  ) {}

  async execute(input: GetDailyCalorieSummaryInput): Promise<DailySummary> {
    const now = input.now ?? new Date();
    const { from, to } = dayBounds(now, input.timeZone);

    // Parallel reads — both are side-effect free
    const [entries, goal] = await Promise.all([
      this.entryRepository.findByDateRange(input.userId, from.getTime(), to.getTime()),
      this.goalRepository.getGoal(input.userId),
    ]);

    let consumed = 0;
    for (const entry of entries) {
      consumed += entry.totalCalories;
    }

    const calorieGoal = goal?.dailyCalorieGoal ?? null;
    const remaining =
      calorieGoal != null ? calorieGoal - consumed : null;

    return { consumed, goal: calorieGoal, remaining };
  }
}
