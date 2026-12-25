<script lang="ts">
  import { onMount } from 'svelte';
  import { libraryExerciseListResponseSchema, type LibraryExerciseDto, type RoutineExerciseDto } from '@gym-up/contracts';
  import { exerciseName } from '#lib/exercise-name';
  import { t } from '#lib/i18n';
  import { cachedGet } from '#lib/offline/cache';
  import { setClock } from '#lib/offline/set-clock.svelte';
  import type { WorkoutView } from '#lib/offline/workout-view.svelte';
  import ExercisePicker from './ExercisePicker.svelte';

  /** Adds exercises to the workout under way or, with `target`, swaps that one. Only this session changes; the routine stays as it is. */
  let {
    view,
    target,
    onclose,
    onreplaced,
  }: {
    view: WorkoutView;
    target?: RoutineExerciseDto;
    onclose: () => void;
    /** Called with the exercise that took the place of `target`. */
    onreplaced?: (exerciseId: string) => void;
  } = $props();

  let library = $state.raw<LibraryExerciseDto[]>([]);
  onMount(async () => {
    const res = await cachedGet('/exercises', libraryExerciseListResponseSchema, { onCached: (c) => (library = c.data.items) }).catch(() => null);
    if (res) library = res.data.items;
  });

  const exercises = $derived(view.snap?.exercises ?? []);

  async function pick(ex: LibraryExerciseDto) {
    const old = target;
    onclose();
    if (!old) return view.addExercise(ex);
    // A set being timed belongs to the exercise that leaves.
    if (view.setNumbers(old).some((n) => view.row(old.exerciseId, n)?.id === setClock.row)) setClock.cancel();
    const saved = view.replaceExercise(old.exerciseId, ex);
    // Before it is stored: the screen of the old exercise has nothing to show any more.
    onreplaced?.(ex.id);
    await saved;
  }

  async function addAll(selected: LibraryExerciseDto[]) {
    for (const ex of selected) await view.addExercise(ex);
    onclose();
  }
</script>

<ExercisePicker
  exercises={library}
  present={exercises.map((e) => e.exerciseId)}
  insteadOf={target?.exerciseId}
  title={target ? t('routine.replace', { name: exerciseName(target.exerciseName) }) : t('workout.addExercise')}
  onpick={pick}
  onadd={addAll}
  allowMultiple={!target}
  {onclose}
/>
