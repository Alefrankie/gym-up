<script lang="ts">
  import { t } from '#lib/i18n';
  import { TYPE_LABELS, equipment, muscle, style } from '#lib/labels';
  import ExerciseHero from './ExerciseHero.svelte';

  /**
   * Everything about one exercise: muscles, equipment, how to do it and its video. Progress lives on the progress screen, one tap away from Recent sessions.
   * Shared by the library page and the routine editor's exercise view.
   */
  let {
    exercise,
    name = '',
  }: {
    name?: string;
    exercise: {
      id: string;
      primaryMuscle: string;
      secondaryMuscles: string[];
      equipment?: string;
      exerciseType?: string;
      styles?: string[];
      instructions?: string | null;
      videoUrl?: string | null;
    };
  } = $props();


</script>

<!-- The same header as the workout exercise screen: figure as background, "Technique ›" opens the shared sheet. -->
<ExerciseHero
  inset
  exerciseId={exercise.id}
  {name}
  primary={exercise.primaryMuscle}
  secondary={exercise.secondaryMuscles}
  top={[muscle(exercise.primaryMuscle), exercise.equipment ? equipment(exercise.equipment) : null].filter(Boolean).join(' · ')}
>
  {#snippet bottom()}{[
      exercise.secondaryMuscles.length ? exercise.secondaryMuscles.map(muscle).join(', ') : null,
      exercise.exerciseType ? (TYPE_LABELS[exercise.exerciseType] ?? exercise.exerciseType) : null,
      exercise.styles?.length ? exercise.styles.map(style).join(', ') : null,
    ].filter(Boolean).join(' · ')}{/snippet}
</ExerciseHero>

