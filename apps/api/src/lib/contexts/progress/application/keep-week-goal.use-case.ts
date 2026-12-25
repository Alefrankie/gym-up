import { dayKey, mondayOf } from '@/lib/shared/calendar-day';
import { type ProgressRepository } from '../domain/ports/ProgressRepository';

/**
 * Runs a change to the person's programs and, when it leaves another weekly goal, stores it from this week on, so
 * the past weeks keep being measured with the goal they had (DR-0047).
 */
export class KeepWeekGoalUseCase {
  constructor(private readonly progressRepository: ProgressRepository) {}

  async around<T>(userId: string, timeZone: string | undefined, change: () => Promise<T>): Promise<T> {
    const before = await this.progressRepository.getWeekGoal(userId);
    const result = await change();
    try {
      const after = await this.progressRepository.getWeekGoal(userId);
      if (after !== before) await this.progressRepository.saveWeekGoal(userId, mondayOf(dayKey(new Date(), timeZone)), after, before);
    } catch (e) {
      // The program is already saved: an error here would tell the person that it was not.
      console.error('week goal not stored', e instanceof Error ? e.message : e);
    }
    return result;
  }
}
