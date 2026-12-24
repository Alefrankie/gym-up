import { addDays, dayBounds, dayKey, instantOf, mondayOf } from '@/lib/shared/calendar-day';
import type { Exercise, RoutineDay, RoutineExercise, Workout } from '@db/schema';
import type { WorkoutRepository } from '@/lib/contexts/workout-tracking/domain/workout.repository';
import type { LastPerformance, ProgramRepository, ProgramRoutine, ProgramTree } from '../domain/program.repository';
import type { AdoptProgramUseCase } from './program.use-cases';

export type NextWorkoutResult =
  | { kind: 'no_routine' }
  | {
      kind: 'workout_day';
      programName: string;
      routineDay: RoutineDay;
      exercises: ReadonlyArray<RoutineExercise & { exercise: Exercise }>;
      workoutStatus: 'not_started' | 'in_progress' | 'completed';
      existingWorkoutId: string | null;
      dayNumber: number;
      /** Last session's best set per exercise id. */
      last: Record<string, LastPerformance>;
      /** Workouts completed since Monday, against the routines in the program. */
      week: { done: number; target: number };
    };

/**
 * The next workout is the next routine in the active program's rotation (ADR-019): the day after the last
 * completed one, wrapping around. A workout already started or finished today pins today's card to that routine.
 * A user with no active program gets the template matching their profile type, adopted lazily.
 */
export class GetNextWorkoutUseCase {
  constructor(
    private readonly programs: ProgramRepository,
    private readonly workouts: WorkoutRepository,
    private readonly adopt: AdoptProgramUseCase,
  ) {}

  async execute(input: { userId: string; routineType: 'hombre' | 'mujer' | null; now?: Date; timeZone?: string }): Promise<NextWorkoutResult> {
    const activeId = await this.programs.getActiveProgramId(input.userId);
    // Neither depends on which day is chosen, so they travel with the program.
    const [active, todaysWorkouts, lastOfActive] = await Promise.all([
      activeId ? this.programs.findTree(activeId) : undefined,
      this.workouts.findAllByUserAndDate(input.userId, input.now ?? new Date(), input.timeZone),
      activeId ? this.programs.lastWorkoutDayNumber(input.userId, activeId) : null,
    ]);
    let tree = active && !active.program.isArchived ? active : undefined;
    let last = tree ? lastOfActive : null;
    if (!tree) {
      if (!input.routineType) return { kind: 'no_routine' };
      const template = await this.programs.findTemplateByType(input.routineType);
      if (!template) return { kind: 'no_routine' };
      tree = await this.adopt.execute(input.userId, template.id);
      last = null; // just adopted: nobody has trained it
    }
    const { routines } = tree;
    if (routines.length === 0) return { kind: 'no_routine' };

    // Several routines can be done on one day: an unfinished one wins, then the latest finished one.
    const inProgram = todaysWorkouts.filter((w) => routines.some((r) => r.day.id === w.routineDayId));
    const today = inProgram.find((w) => w.status === 'in_progress') ?? inProgram[0];
    const todays = today ? routines.find((r) => r.day.id === today.routineDayId) : undefined;

    let chosen = todays;
    if (!chosen) {
      const index = last === null ? 0 : routines.findIndex((r) => r.day.dayNumber > last);
      chosen = routines[index === -1 ? 0 : index]!;
    }

    return this.describe(input.userId, tree, chosen, today, todays, input.now, input.timeZone);
  }

  /** Any routine of a program the user can see, to start it on any day (not only the one the rotation says). */
  async forRoutine(input: { userId: string; routineDayId: string; now?: Date; timeZone?: string }): Promise<NextWorkoutResult> {
    const programId = await this.programs.findProgramIdOfRoutine(input.routineDayId);
    if (!programId) return { kind: 'no_routine' };
    const tree = await this.programs.findTree(programId);
    if (!tree || tree.program.isArchived) return { kind: 'no_routine' };
    if (!tree.program.isTemplate && tree.program.ownerId !== input.userId) return { kind: 'no_routine' };
    const chosen = tree.routines.find((r) => r.day.id === input.routineDayId);
    if (!chosen) return { kind: 'no_routine' };
    const todays = (await this.workouts.findAllByUserAndDate(input.userId, input.now ?? new Date(), input.timeZone)).find(
      (w) => w.routineDayId === input.routineDayId,
    );
    return this.describe(input.userId, tree, chosen, todays, todays ? chosen : undefined, input.now, input.timeZone);
  }

  private async describe(
    userId: string,
    tree: ProgramTree,
    chosen: ProgramRoutine,
    today: Workout | undefined,
    todays: ProgramRoutine | undefined,
    now: Date = new Date(),
    timeZone?: string,
  ): Promise<NextWorkoutResult> {
    // Monday to Sunday on the person's calendar.
    const monday = mondayOf(dayKey(now, timeZone));
    const [last, done] = await Promise.all([
      this.exerciseHistory(userId, chosen.slots.map((s) => s.exerciseId), now, timeZone),
      this.workouts.countCompletedBetween(userId, instantOf(monday, timeZone), instantOf(addDays(monday, 7), timeZone)),
    ]);

    return {
      kind: 'workout_day',
      programName: tree.program.name,
      routineDay: chosen.day,
      exercises: chosen.slots,
      workoutStatus: todays && today ? (today.status === 'completed' ? 'completed' : 'in_progress') : 'not_started',
      existingWorkoutId: todays && today ? today.id : null,
      dayNumber: chosen.day.dayNumber,
      last: Object.fromEntries(last),
      week: {
        done,
        target: tree.routines.some((r) => r.weekdays.length > 0)
          ? tree.routines.reduce((n, r) => n + Math.max(1, r.weekdays.length), 0)
          : tree.routines.length,
      },
    };
  }

  /** The last time each exercise was done before the day `at` falls on. */
  async exerciseHistory(userId: string, exerciseIds: string[], at: Date, timeZone?: string): Promise<Map<string, LastPerformance>> {
    return this.programs.lastPerformance(userId, exerciseIds, dayBounds(at, timeZone).from);
  }
}
