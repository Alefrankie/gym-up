<script lang="ts">
  import { exerciseName } from '#lib/exercise-name';
  import { t } from '#lib/i18n';
  import { onMount } from 'svelte';
  import type { LibraryExerciseDto } from '@gym-up/contracts';
  import { equipment, muscle } from '#lib/labels';
  import Sheet from './Sheet.svelte';
  import MuscleFigure from './MuscleFigure.svelte';
  import ExerciseFilters from './ExerciseFilters.svelte';
  import { emptyFilter, filterExercises } from '#lib/exercise-filter';

  /** Pick one library exercise: the shared bottom sheet with the library filters and a grouped list. */
  let {
    exercises,
    title,
    onpick,
    onclose,
  }: {
    exercises: LibraryExerciseDto[];
    title: string;
    onpick: (exercise: LibraryExerciseDto) => void;
    onclose: () => void;
  } = $props();

  let filter = $state(emptyFilter());
  let body: HTMLDivElement;
  const matches = $derived(filterExercises(exercises, filter, (e) => exerciseName(e.name)).slice(0, 80));

  // The Sheet focuses its close button on mount (children mount first); searching is the point here, so take focus after.
  onMount(() => {
    body.querySelector<HTMLInputElement>('input[type="search"]')?.focus({ preventScroll: true });
  });
</script>

<Sheet {title} {onclose}>
  <div class="picker" bind:this={body}>
    <ExerciseFilters bind:filter />
    {#if matches.length}
      <ul class="list">
        {#each matches as ex (ex.id)}
          <li>
            <button type="button" class="pick" onclick={() => onpick(ex)}>
              <span class="tile"><MuscleFigure primary={ex.primaryMuscle} secondary={ex.secondaryMuscles} size={22} /></span>
              <span class="grow">
                <strong>{exerciseName(ex.name)}</strong>
                <span class="muted">{muscle(ex.primaryMuscle)} · {equipment(ex.equipment)}</span>
              </span>
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="empty">{t('library.noMatch')}</p>
    {/if}
  </div>
</Sheet>

<style>
  .picker {
    display: grid;
    gap: 0.6rem;
  }
  .pick {
    flex: 1;
    min-width: 0;
    min-height: 56px;
    display: flex;
    align-items: center;
    gap: 0.7rem;
    padding: 0.4rem 0.9rem 0.4rem 0.6rem;
    border-radius: 0;
    background: none;
    box-shadow: none;
    color: var(--text);
    text-align: left;
    font-weight: 400;
  }
  .pick:active:not(:disabled) {
    background: var(--surface-hi);
  }
  .tile {
    flex: none;
    display: grid;
    place-items: center;
    width: 40px;
    height: 44px;
    border-radius: var(--radius-sm);
    background: var(--surface-hi);
    box-shadow: 0 0 0 1px var(--line) inset;
  }
</style>
