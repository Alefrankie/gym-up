<script lang="ts">
  import LoadError from '#lib/components/LoadError.svelte';
  import BackLink from '#lib/components/BackLink.svelte';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { exerciseName } from '#lib/exercise-name';
  import { t, tn } from '#lib/i18n';
  import Select from '#lib/components/Select.svelte';
  import { onMount } from 'svelte';
  import type { Snapshot } from '@sveltejs/kit';
  import { EQUIPMENT, libraryExerciseListResponseSchema, type LibraryExerciseDto } from '@gym-up/contracts';
  import { ApiRequestError, NetworkError } from '#lib/api/client';
  import { cachedGet } from '#lib/offline/cache';
  import { EQUIPMENT_LABELS, equipment as eqLabel, muscle as muscleLabel } from '#lib/labels';
  import { session } from '#lib/session';
  import AppNav from '#lib/components/AppNav.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import IconButton from '#lib/components/IconButton.svelte';
  import ExerciseFilters from '#lib/components/ExerciseFilters.svelte';
  import { inSteps } from '#lib/in-steps.svelte';
  import { emptyFilter, filterExercises, FIRST_ROWS, firstRows, groupByMuscle, MORE_ROWS, type ExerciseFilter, isOthers } from '#lib/exercise-filter';
  import ExerciseThumb from '#lib/components/ExerciseThumb.svelte';
  import SectionHeader from '#lib/components/SectionHeader.svelte';

  // Raw: hundreds of rows that are only ever replaced whole.
  let items = $state.raw<LibraryExerciseDto[]>([]);
  let loaded = $state(false);
  let error = $state<string | null>(null);
  let stale = $state(false);
  let filter = $state(emptyFilter());
  let mineOnly = $state(false);

  // The whole catalog is small (tens of rows), so it is fetched once and filtered on the device: instant and offline.
  onMount(async () => {
    if (!(await session.require())) return;
    try {
      const res = await cachedGet('/exercises', libraryExerciseListResponseSchema, { onCached: (c) => ((items = c.data.items), (loaded = true)) });
      // The saved copy is usually the same: drawing the whole list again would only cost time.
      if (JSON.stringify(res.data.items) !== JSON.stringify(items)) items = res.data.items;
      loaded = true;
      stale = res.stale;
    } catch (e) {
      error =
        e instanceof NetworkError
          ? t('library.offlineEmpty')
          : e instanceof ApiRequestError
            ? e.message
            : t('library.loadError');
    }
  });

  const visible = $derived(
    filterExercises(items, filter, (e) => exerciseName(e.name)).filter((e) => !mineOnly || (e.isCustom && e.ownerId === session.user?.id)),
  );
  // Grouped by primary muscle (DR-0041); a search keeps one list ranked by relevance.
  const groups = $derived(filter.q.trim() ? [{ muscle: '', items: visible }] : groupByMuscle(visible));
  const steps = inSteps(() => visible.length, FIRST_ROWS, MORE_ROWS);

  // Coming back from an exercise finds the same search and filters.
  export const snapshot: Snapshot<{ filter: ExerciseFilter; mineOnly: boolean }> = {
    capture: () => ({ filter: $state.snapshot(filter), mineOnly }),
    restore: (was) => {
      filter = was.filter;
      mineOnly = was.mineOnly;
    },
  };
</script>

<main>
  <BackLink href="/programs" label={t('nav.train')} />
  <h1>{t('library.title')}</h1>
  {#if stale}<p class="muted">{t('library.stale')}</p>{/if}
  {#if error}<LoadError message={error} retry={!loaded} />{/if}

  <ExerciseFilters bind:filter />

  <div class="tally">
    <p class="muted" role="status">{#if loaded}{tn('workout.exerciseCount', visible.length)}{/if}</p>
    <button type="button" class="chip" class:on={mineOnly} aria-pressed={mineOnly} onclick={() => (mineOnly = !mineOnly)}>{t('library.mineOnly')}</button>
  </div>

  {#if !loaded && error}
    <!-- The reason and the way to try again are above. Nothing is known about the list: it is not "no match". -->
  {:else if !loaded}
    <Skeleton rows={8} tile={64} height={88} />
  {:else if visible.length === 0}
    <section class="card empty">
      <p>{t('library.noMatch')}</p>
      <a href="/library/new">{t('library.createOwn')}</a>
    </section>
  {:else}
    {#each firstRows(groups, steps.shown) as g (g.muscle)}
      <section class="group" aria-label={g.muscle ? muscleLabel(g.muscle) : undefined}>
        {#if g.muscle}<div class="group-head"><SectionHeader title={muscleLabel(g.muscle)} subtitle={tn('workout.exerciseCount', g.items.length)} /></div>{/if}
        <ul class="list">
          {#each g.drawn as e (e.id)}
            <li>
              <a href={`/library/${e.id}`}>
                <ExerciseThumb name={e.name} primary={e.primaryMuscle} secondary={e.secondaryMuscles} equipment={e.equipment} size={48} />
                <span class="grow">
                  <strong>{exerciseName(e.name)}{#if e.isFavorite} <Icon name="star" size={14} />{/if}{#if e.isCustom && !isOthers(e, session.user?.id)} <span class="badge">{t('library.custom')}</span>{/if}</strong>
                  <span class="muted">{eqLabel(e.equipment)}{#if e.isUnilateral}{' · '}{t('library.unilateral')}{/if}{#if isOthers(e, session.user?.id)}{' · '}{t('library.others')}{/if}</span>
                </span>
                <span class="chev" aria-hidden="true"><Icon name="right" size={18} /></span>
              </a>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  {/if}

  <div class="fab"><IconButton label={t('library.new')} href="/library/new" /></div>
</main>

<AppNav />

<style> /* dis-lint-ignore: .fab floats one round IconButton above the dock; it is not a bottom action bar */
  /* The library's "+" is the shared IconButton, lifted above the dock by this wrapper. */
  .fab {
    position: fixed;
    right: 1rem;
    bottom: calc(5.4rem + env(safe-area-inset-bottom));
    @media (orientation: landscape) and (max-height: 500px) and (min-width: 720px) {
      bottom: calc(1rem + env(safe-area-inset-bottom)); /* the dock stands at the side (AppNav) */
    }
    border-radius: 50%;
    box-shadow: var(--shadow-pop);
  }
  .tally {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin: 0.5rem 0 1rem;
  }
  .tally p {
    margin: 0;
    font-size: var(--t-sm);
  }
  /* Each muscle's title stays in view while its rows scroll; off-screen rows skip layout and paint. By row, not by
     group: a guessed group height would put its rows, and the way back to one, in the wrong place. */
  .list li {
    content-visibility: auto;
    contain-intrinsic-size: auto 70px;
  }
  .group-head {
    position: sticky;
    top: 0;
    z-index: 1;
    padding-top: calc(0.5rem + env(safe-area-inset-top));
    background: var(--bg);
  }
  .group-head :global(.section-header) {
    margin-bottom: 0.375rem;
  }
  .list a > :global(svg:last-child) {
    flex: none;
    color: var(--faint);
  }
</style>
