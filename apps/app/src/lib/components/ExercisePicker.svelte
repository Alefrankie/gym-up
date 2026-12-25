<script lang="ts">
  import { exerciseName } from '#lib/exercise-name';
  import { t, tn } from '#lib/i18n';
  import { onMount } from 'svelte';
  import type { LibraryExerciseDto } from '@gym-up/contracts';
  import { equipment, muscle } from '#lib/labels';
  import Sheet from './Sheet.svelte';
  import ExerciseThumb from './ExerciseThumb.svelte';
  import Icon from './Icon.svelte';
  import ExerciseFilters from './ExerciseFilters.svelte';
  import SectionHeader from './SectionHeader.svelte';
  import { session } from '#lib/session';
  import { similarExercises } from '#lib/similar-exercises';
  import { inSteps } from '#lib/in-steps.svelte';
  import { emptyFilter, filterExercises, FIRST_ROWS, firstRows, groupByMuscle, hasFilter, isOthers, MORE_ROWS, recentExercises } from '#lib/exercise-filter';

  /** Pick one library exercise: the shared bottom sheet with the library filters and a grouped list. */
  let {
    exercises,
    title,
    onpick,
    onadd,
    onclose,
    present = [],
    insteadOf,
    allowMultiple = false,
    maxSelection = 80,
  }: {
    exercises: LibraryExerciseDto[];
    title: string;
    onpick: (exercise: LibraryExerciseDto) => void;
    onadd: (exercises: LibraryExerciseDto[]) => void;
    onclose: () => void;
    /** Exercises the list already has: shown as such, never offered twice. */
    present?: string[];
    /** The exercise being swapped: the list opens with the closest ones to it. */
    insteadOf?: string;
    allowMultiple?: boolean;
    maxSelection?: number;
  } = $props();

  const taken = $derived(new Set(present));
  let filter = $state(emptyFilter());
  let selectedIds = $state<string[]>([]);
  let adding = $state(false);
  let body: HTMLDivElement;
  const matches = $derived(filterExercises(exercises.filter((e) => !isOthers(e, session.user?.id)), filter, (e) => exerciseName(e.name)));
  /**
   * DR-0041: with no filter the list opens on favourites and recents (when swapping, on the closest ones first),
   * then every exercise grouped by muscle;
   * a search is one list ranked by relevance; the other filters keep the muscle groups.
   */
  const sections = $derived.by((): { key: string; title: string; items: LibraryExerciseDto[] }[] => {
    if (filter.q.trim()) return [{ key: 'results', title: '', items: matches }];
    const groups = groupByMuscle(matches).map((g) => ({ key: g.muscle, title: muscle(g.muscle), items: g.items }));
    if (hasFilter(filter)) return groups;
    const target = insteadOf ? exercises.find((e) => e.id === insteadOf) : undefined;
    const similar = target ? similarExercises(matches, target, taken) : [];
    const favorites = matches.filter((e) => e.isFavorite);
    const recent = recentExercises(matches);
    return [
      ...(similar.length ? [{ key: 'similar', title: t('library.similar'), items: similar }] : []),
      ...(favorites.length ? [{ key: 'favorites', title: t('library.favorites'), items: favorites }] : []),
      ...(recent.length ? [{ key: 'recent', title: t('library.recent'), items: recent }] : []),
      ...groups,
    ];
  });
  const steps = inSteps(() => sections.reduce((n, s) => n + s.items.length, 0), FIRST_ROWS, MORE_ROWS);
  const selectedExercises = $derived(selectedIds.flatMap((id) => {
    const exercise = exercises.find((item) => item.id === id);
    return exercise ? [exercise] : [];
  }));

  function choose(exercise: LibraryExerciseDto) {
    if (!allowMultiple) {
      onpick(exercise);
      return;
    }
    if (!selectedIds.includes(exercise.id) && selectedIds.length >= maxSelection) return;
    selectedIds = selectedIds.includes(exercise.id)
      ? selectedIds.filter((id) => id !== exercise.id)
      : [...selectedIds, exercise.id];
  }

  function clearFilters() {
    filter.q = '';
    filter.muscle = '';
    filter.equipment = '';
    filter.style = '';
  }

  async function addSelected() {
    if (adding || !selectedExercises.length) return;
    adding = true;
    try {
      await onadd(selectedExercises);
    } finally {
      adding = false;
    }
  }

  // The Sheet focuses its close button on mount (children mount first); searching is the point here, so take focus after.
  onMount(() => {
    body.querySelector<HTMLInputElement>('input[type="search"]')?.focus({ preventScroll: true });
  });
</script>

<Sheet {title} {onclose}>
  <div class="picker" bind:this={body}>
    <ExerciseFilters bind:filter presentation="picker" />
    {#if matches.length}
      <div class="scroll">
        {#each firstRows(sections, steps.shown) as s (s.key)}
          <section class="group" aria-label={s.title || undefined}>
            {#if s.title}<div class="group-head"><SectionHeader title={s.title} /></div>{/if}
            <ul class="list">
              {#each s.drawn as ex (ex.id)}
                <li>
                  <button type="button" class="pick" class:selected={selectedIds.includes(ex.id)} aria-pressed={allowMultiple ? selectedIds.includes(ex.id) : undefined} class:taken={taken.has(ex.id)} disabled={taken.has(ex.id) || (allowMultiple && selectedIds.length >= maxSelection && !selectedIds.includes(ex.id))} onclick={() => choose(ex)}>
                    <ExerciseThumb name={ex.name} primary={ex.primaryMuscle} secondary={ex.secondaryMuscles} equipment={ex.equipment} size={44} />
                    <span class="grow">
                      <strong>{exerciseName(ex.name)}</strong>
                      <span class="muted">{#if taken.has(ex.id)}{t('library.present')}{:else}{muscle(ex.primaryMuscle)} · {equipment(ex.equipment)}{#if ex.isUnilateral}{' · '}{t('library.unilateral')}{/if}{/if}</span>
                    </span>
                    {#if allowMultiple && !taken.has(ex.id)}
                      <span class="check" class:checked={selectedIds.includes(ex.id)} aria-hidden="true">
                        {#if selectedIds.includes(ex.id)}<Icon name="check" size={16} />{/if}
                      </span>
                    {/if}
                  </button>
                </li>
              {/each}
            </ul>
          </section>
        {/each}
      </div>
    {:else}
      <div class="empty">
        <p>{t('library.noMatch')}</p>
        <button type="button" class="clear" onclick={clearFilters}>{t('library.clearFilters')}</button>
      </div>
    {/if}
    {#if allowMultiple}
      <footer>
        <button type="button" class="add" aria-busy={adding} disabled={adding || !selectedExercises.length} onclick={addSelected}>
          {tn('library.addSelected', selectedExercises.length)}
          <Icon name="right" size={18} />
        </button>
      </footer>
    {/if}
  </div>
</Sheet>

<style>
  .picker {
    display: grid;
    gap: 0.45rem;
    min-height: 0;
  }
  .picker :global(.filters) { gap: 0.35rem; }
  /* One scroll for every section (DR-0041); each muscle's title sticks while its rows pass under it. */
  .scroll {
    max-height: 48dvh;
    overflow-y: auto;
    scrollbar-width: none;
  }
  .scroll::-webkit-scrollbar { display: none; }
  .group-head {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--surface);
  }
  .group-head :global(.section-header) {
    min-height: 32px;
    margin: 0.75rem 0 0.25rem;
  }
  .picker .list {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .list li { min-width: 0; content-visibility: auto; contain-intrinsic-size: auto 64px; border-bottom: 1px solid var(--line); }
  .pick {
    flex: 1;
    min-width: 0;
    min-height: 64px;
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
    transition: background-color 140ms var(--ease);
  }
  .pick.selected { background: var(--accent-soft); }
  .pick:disabled:not(.taken) { opacity: 0.45; }
  /* Its line says why it cannot be chosen, so it stays readable. */
  .pick.taken { opacity: 1; }
  .pick.taken strong { color: var(--muted); }
  .check {
    flex: none;
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border: 1.5px solid var(--control-edge);
    border-radius: 8px;
    color: var(--accent-ink);
  }
  .check.checked { border-color: var(--accent); background: var(--accent); }
  footer {
    position: sticky;
    bottom: 0;
    padding-top: 0.5rem;
    background: var(--surface);
  }
  .add {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    width: 100%;
    min-height: 48px;
    border: 0;
    border-radius: var(--radius-md);
    background: var(--accent);
    color: var(--accent-ink);
    font: inherit;
    font-weight: 650;
  }
  .add:disabled { background: var(--raised); color: var(--muted); }
  .picker .empty { display: grid; justify-items: center; gap: 0.65rem; padding: 2.5rem 1rem; text-align: center; }
  .empty p { margin: 0; color: var(--muted); }
  .clear { min-height: 44px; border: 1px solid var(--line-strong); border-radius: var(--radius); background: transparent; color: var(--accent-hi); padding: 0.5rem 0.85rem; }
  .pick:active:not(:disabled) {
    background: var(--surface-hi);
  }
</style>
