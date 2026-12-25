// src/lib/contexts/progress/infrastructure/sqlite/sqlite-progress.repository.ts
//
// SQLite-backed implementation of ProgressRepository.
//
// Per ADR-007 + ADR-011: implements the abstract port, consumes the Drizzle `db`.
// Per ADR-004 (read-all on workouts / workout_entries): no ownership guard —
// the use-case layer enforces the userId scope.
// Per ADR-006: weights are returned in KG. No conversion here.
// Per golden-rules (Cross-Context Isolation): reads from the same tables
// as workout-tracking but does NOT import any workout-tracking repository.

import { and, asc, desc, eq, gte, min, ne } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { exercises, profiles, routineDays, routineDayWeekdays, streakFreezes, weekGoals, workoutEntries, workouts } from '@db/schema';
import type { RecordCandidate } from '../../domain/personal-records';
import type { CalendarDay, Streak } from '../../domain/progress.types';
import {
  type ProgressRepository,
  type RawEntry,
} from '../../domain/ports/ProgressRepository';

import { addDays, dayKey } from '@/lib/shared/calendar-day';

/** Earlier than any workout: the goal of the weeks before the first change. */
const FIRST_WEEK = '0001-01-01';

export class SqliteProgressRepository implements ProgressRepository {
  constructor(private readonly db: Db) {}

  async getExerciseHistory(
    userId: string,
    exerciseId: string,
    since: Date | null,
  ): Promise<RawEntry[]> {
    const rows = await this.db
      .select({
        workoutDate: workouts.workoutDate,
        reps: workoutEntries.reps,
        repsRight: workoutEntries.repsRight,
        durationSeconds: workoutEntries.durationSeconds,
        distanceM: workoutEntries.distanceM,
        weight: workoutEntries.weight,
      })
      .from(workoutEntries)
      .innerJoin(workouts, eq(workouts.id, workoutEntries.workoutId))
      .where(
        and(
          eq(workouts.userId, userId),
          eq(workouts.status, 'completed'),
          eq(workoutEntries.exerciseId, exerciseId),
          eq(workoutEntries.completed, true),
          // Warm-ups add no volume and set no mark, as in the history and the records.
          ne(workoutEntries.setType, 'warmup'),
          since ? gte(workouts.workoutDate, since) : undefined,
        ),
      )
      .orderBy(asc(workouts.workoutDate));
    return rows;
  }

  async getRecordCandidates(userId: string): Promise<RecordCandidate[]> {
    const rows = await this.db
      .select({
        exerciseId: exercises.id,
        name: exercises.name,
        muscleGroup: exercises.muscleGroup,
        equipment: exercises.equipment,
        weight: workoutEntries.weight,
        reps: workoutEntries.reps,
        repsRight: workoutEntries.repsRight,
        durationSeconds: workoutEntries.durationSeconds,
        firstDone: min(workouts.workoutDate),
      })
      .from(workoutEntries)
      .innerJoin(workouts, eq(workouts.id, workoutEntries.workoutId))
      .innerJoin(exercises, eq(exercises.id, workoutEntries.exerciseId))
      .where(
        and(
          eq(workouts.userId, userId),
          eq(workouts.status, 'completed'),
          eq(workoutEntries.completed, true),
          ne(workoutEntries.setType, 'warmup'),
        ),
      )
      .groupBy(exercises.id, workoutEntries.weight, workoutEntries.reps, workoutEntries.repsRight, workoutEntries.durationSeconds);
    return rows.flatMap((r) => (r.firstDone ? [{ ...r, firstDone: r.firstDone }] : []));
  }

  async getCalendarData(userId: string, days: number, timeZone?: string): Promise<CalendarDay[]> {
    // Pull all distinct completed workout dates for the user.
    const dateRows = await this.db
      .select({ id: workouts.id, workoutDate: workouts.workoutDate })
      .from(workouts)
      .where(
        and(eq(workouts.userId, userId), eq(workouts.status, 'completed')),
      )
      .orderBy(asc(workouts.workoutDate));

    // Date → workout id (the latest one of a day wins) and how many there were.
    const workoutDates = new Map<string, { id: string; count: number }>();
    for (const r of dateRows) {
      const day = dayKey(r.workoutDate, timeZone);
      workoutDates.set(day, { id: r.id, count: (workoutDates.get(day)?.count ?? 0) + 1 });
    }

    // The last N calendar days, oldest first, ending with the person's today.
    const today = dayKey(new Date(), timeZone);
    return Array.from({ length: days }, (_, i) => addDays(today, i - days + 1)).map((date) => {
      const done = workoutDates.get(date);
      return { date, hasWorkout: !!done, workoutId: done?.id, ...(done && done.count > 1 ? { workouts: done.count } : {}) };
    });
  }

  async getStreak(userId: string, timeZone?: string): Promise<Streak> {
    const [dateRows, freezeRows, plan, goalRows] = await Promise.all([
      this.db
        .selectDistinct({ workoutDate: workouts.workoutDate })
        .from(workouts)
        .where(and(eq(workouts.userId, userId), eq(workouts.status, 'completed')))
        .orderBy(asc(workouts.workoutDate)),
      this.db.select({ day: streakFreezes.day }).from(streakFreezes).where(eq(streakFreezes.userId, userId)),
      this.getWeekPlan(userId),
      this.db
        .select({ fromWeek: weekGoals.fromWeek, goal: weekGoals.goal })
        .from(weekGoals)
        .where(eq(weekGoals.userId, userId))
        .orderBy(desc(weekGoals.fromWeek)),
    ]);
    const { restDays } = plan;

    const dateSet = new Set(dateRows.map((r) => dayKey(r.workoutDate, timeZone)));
    const total = dateSet.size;
    const frozen = new Set(freezeRows.map((r) => r.day));
    const frozenDays = [...frozen].sort();
    const today = asDate(dayKey(new Date(), timeZone));
    const yesterday = shiftDays(today, -1);

    // Planned rest days and frozen days are neutral; a missed planned training day breaks the streak.
    const neutral = (d: Date) => restDays.has(d.getUTCDay()) || frozen.has(toDateKey(d));
    const countFrom = (start: Date) => {
      let n = 0;
      // Neutral days never end the walk alone, so stop once we pass the oldest record.
      const oldest = Math.min(...[...dateSet, ...frozen].map((k) => Date.parse(k)));
      for (let c = start; c.getTime() >= oldest; c = shiftDays(c, -1)) {
        if (dateSet.has(toDateKey(c))) n++;
        else if (!neutral(c)) break;
      }
      return n;
    };

    let current = 0;
    if (total > 0) {
      if (dateSet.has(toDateKey(today)) || neutral(today)) current = countFrom(today);
      else if (dateSet.has(toDateKey(yesterday)) || neutral(yesterday)) current = countFrom(yesterday);
    }

    // One freeze per ISO week (Mon–Sun) of yesterday, only for a missed training day with a streak to save.
    const monday = mondayOf(yesterday);
    const weekUsed = [0, 1, 2, 3, 4, 5, 6].some((i) => frozen.has(toDateKey(shiftDays(monday, i))));
    // A program without weekdays has no missed day: any other day of the week can make up for it.
    const canFreeze =
      !plan.anyDay && !dateSet.has(toDateKey(yesterday)) && !neutral(yesterday) && !weekUsed && countFrom(shiftDays(yesterday, -1)) > 0;

    // Training days per week, keyed by its Monday. A frozen day stands in for the one missed.
    const perWeek = new Map<number, number>();
    for (const key of new Set([...dateSet, ...frozen])) {
      const week = mondayOf(new Date(key)).getTime();
      perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
    }
    const thisWeek = mondayOf(today);
    // Each past week with the goal it had (DR-0047); this one with the plan as it is now.
    const goalOf = (week: Date) => {
      const key = toDateKey(week);
      const stored = week < thisWeek ? goalRows.find((g) => g.fromWeek <= key)?.goal : undefined;
      return stored ?? plan.target ?? 1;
    };
    const reached = (week: Date) => (perWeek.get(week.getTime()) ?? 0) >= goalOf(week);
    let weeks = reached(thisWeek) ? 1 : 0;
    for (let w = shiftDays(thisWeek, -7); reached(w); w = shiftDays(w, -7)) weeks++;

    return { current, total, weeks, weekTarget: plan.target, canFreeze, frozenDays };
  }

  async addFreeze(userId: string, day: string): Promise<void> {
    await this.db.insert(streakFreezes).values({ userId, day, createdAt: Date.now() }).onConflictDoNothing();
  }

  async getWeekGoal(userId: string): Promise<number | null> {
    return (await this.getWeekPlan(userId)).target;
  }

  async saveWeekGoal(userId: string, fromWeek: string, goal: number | null, before: number | null): Promise<void> {
    const [stored] = await this.db.select({ fromWeek: weekGoals.fromWeek }).from(weekGoals).where(eq(weekGoals.userId, userId)).limit(1);
    if (!stored) {
      if (before === null) return;
      await this.db.insert(weekGoals).values({ userId, fromWeek: FIRST_WEEK, goal: before }).onConflictDoNothing();
    }
    const days = goal ?? 1;
    await this.db.insert(weekGoals).values({ userId, fromWeek, goal: days }).onConflictDoUpdate({ target: [weekGoals.userId, weekGoals.fromWeek], set: { goal: days } });
  }

  /**
   * What the active program asks of a week. Weekdays omitted from its schedule are planned rest days;
   * a program without any (`anyDay`) is a rotation: each routine once a week, whichever the day.
   */
  private async getWeekPlan(userId: string): Promise<{ restDays: Set<number>; target: number | null; anyDay: boolean }> {
    const profileRows = await this.db
      .select({ activeProgramId: profiles.activeProgramId })
      .from(profiles)
      .where(eq(profiles.id, userId))
      .limit(1);
    const programId = profileRows[0]?.activeProgramId;
    if (!programId) return { restDays: new Set(), target: null, anyDay: false };

    const [legacyRows, weekdayRows] = await Promise.all([this.db
      .select({ weekday: routineDays.weekday })
      .from(routineDays)
      .where(eq(routineDays.routineId, programId)), this.db
      .select({ weekday: routineDayWeekdays.weekday })
      .from(routineDayWeekdays)
      .innerJoin(routineDays, eq(routineDays.id, routineDayWeekdays.routineDayId))
      .where(eq(routineDays.routineId, programId))]);
    const plannedDays = new Set([...legacyRows.flatMap((row) => row.weekday === null ? [] : [row.weekday]), ...weekdayRows.map((row) => row.weekday)]);
    if (plannedDays.size === 0) {
      return { restDays: new Set(), target: legacyRows.length ? Math.min(7, legacyRows.length) : null, anyDay: legacyRows.length > 0 };
    }

    return { restDays: new Set([0, 1, 2, 3, 4, 5, 6].filter((day) => !plannedDays.has(day))), target: plannedDays.size, anyDay: false };
  }
}

// ---------- local helpers ----------

/** A calendar day as midnight UTC, so that whole days can be added to it. */
const asDate = (key: string): Date => new Date(Date.parse(key));

const toDateKey = (d: Date): string => d.toISOString().slice(0, 10);

const shiftDays = (d: Date, days: number): Date => new Date(d.getTime() + days * 86_400_000);

/** Monday of the day's week. */
const mondayOf = (d: Date): Date => shiftDays(d, -((d.getUTCDay() + 6) % 7));
