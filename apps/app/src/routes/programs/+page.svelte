<script lang="ts">
  import Facts from '#lib/components/Facts.svelte';
  import LoadError from '#lib/components/LoadError.svelte';
  import { programLabel } from '#lib/plan-names';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { t, tn } from '#lib/i18n';
  import { onMount } from 'svelte';
  import type { Snapshot } from '@sveltejs/kit';
  import { programListResponseSchema, type ProgramListResponse, type ProgramSummaryDto } from '@gym-up/contracts';
  import { ApiRequestError, NetworkError } from '#lib/api/client';
  import { afterRead, cachedGet } from '#lib/offline/cache';
  import { session } from '#lib/session';
  import AppNav from '#lib/components/AppNav.svelte';
  import IconButton from '#lib/components/IconButton.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import NewProgramSheet from '#lib/components/NewProgramSheet.svelte';
  import ProgramThumb from '#lib/components/ProgramThumb.svelte';

  let data = $state<ProgramListResponse | null>(null);
  let error = $state<string | null>(null);
  let stale = $state(false);
  let creating = $state(false);
  let q = $state('');
  let filter = $state<'all' | 'mine' | 'templates'>('all');

  onMount(async () => {
    if (!(await session.require())) return;
    try {
      // A new account that comes here straight from Home: its first program may still be in the making.
      const making = afterRead('/workouts/today');
      let res = await cachedGet('/programs', programListResponseSchema, { onCached: (c) => (data = c.data) });
      if (!res.data.activeProgramId && (await making)) res = await cachedGet('/programs', programListResponseSchema);
      data = res.data;
      stale = res.stale;
    } catch (e) {
      error =
        e instanceof NetworkError
          ? t('programs.offlineEmpty')
          : e instanceof ApiRequestError
            ? e.message
            : t('programs.loadError');
    }
  });

  const goal = (g: string): string => ({ hypertrophy: t('programs.goal.hypertrophy'), strength: t('programs.goal.strength'), general: t('programs.goal.general') })[g] ?? g;
  const level = (l: string): string =>
    ({ beginner: t('programs.level.beginner'), intermediate: t('programs.level.intermediate'), advanced: t('programs.level.advanced') })[l] ?? l;
  const meta = (p: ProgramSummaryDto) => [
    tn('programs.days', p.routineCount),
    p.exerciseCount ? tn('programs.exercises', p.exerciseCount) : null,
    p.level && level(p.level),
    p.goal && goal(p.goal),
  ];

  const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const match = (p: ProgramSummaryDto) => !q || norm(`${programLabel(p.name)} ${p.name}`).includes(norm(q));
  // The active program leads the list; the rest of yours follow, then the templates.
  const mine = $derived(
    [...(data?.mine ?? [])].sort((a, b) => Number(b.id === data?.activeProgramId) - Number(a.id === data?.activeProgramId)).filter(match),
  );
  const templates = $derived((data?.templates ?? []).filter(match));

  // Coming back from a program finds the same search and filter tab.
  export const snapshot: Snapshot<{ q: string; filter: 'all' | 'mine' | 'templates' }> = {
    capture: () => ({ q, filter }),
    restore: (was) => {
      q = was.q;
      filter = was.filter;
    },
  };
</script>

<main>
  <header class="top">
    <h1>{t('nav.train')}</h1>
    <IconButton label={t('programs.new')} disabled={!data} onclick={() => (creating = true)} />
  </header>
  {#if stale}<p class="muted">{t('programs.stale')}</p>{/if}
  {#if error}<LoadError message={error} retry={!data} />{/if}

  <label class="search">
    <Icon name="search" size={18} />
    <input type="search" placeholder={t('programs.search')} aria-label={t('programs.search')} bind:value={q} />
  </label>

  <div class="chips" role="group" aria-label={t('programs.filter')}>
    <button type="button" class="chip" class:on={filter === 'all'} aria-pressed={filter === 'all'} onclick={() => (filter = 'all')}>{t('programs.filterAll')}</button>
    <button type="button" class="chip" class:on={filter === 'mine'} aria-pressed={filter === 'mine'} onclick={() => (filter = 'mine')}>{t('programs.mine')}</button>
    <button type="button" class="chip" class:on={filter === 'templates'} aria-pressed={filter === 'templates'} onclick={() => (filter = 'templates')}>{t('programs.templates')}</button>
    <a class="chip" href="/library"><Icon name="book" size={14} /> {t('programs.exercisesLink')}</a>
  </div>

  {#if !data && !error}
    <div class="wait"><Skeleton variant="card" rows={4} height={96} /></div>
  {:else if data}
    {#snippet row(p: ProgramSummaryDto)}
      <li>
        <a class="row" href={`/programs/${p.id}`}>
          <ProgramThumb muscles={p.muscles} />
          <span class="grow">
            <strong>{programLabel(p.name)}</strong>
            <span class="muted"><Facts of={meta(p)} /></span>
            {#if p.id === data?.activeProgramId}<span class="active"><span class="dot"></span>{t('programs.active')}</span>{/if}
          </span>
          <span class="chev" aria-hidden="true"><Icon name="right" size={18} /></span>
        </a>
      </li>
    {/snippet}

    {@const active = !q ? mine.find((p) => p.id === data?.activeProgramId) : undefined}
    {#if active && filter !== 'templates'}
      <!-- DR-0037: the program you follow leads the screen as the large tile. -->
      <a class="hero fit" href={`/programs/${active.id}`}>
        <span class="lab"><span class="dot"></span>{t('programs.active')}</span>
        <strong class="hero-name">{programLabel(active.name)}</strong>
        <span class="muted"><Facts of={meta(active)} /></span>
        <span class="hero-thumb extra"><ProgramThumb muscles={active.muscles} /></span>
        <span class="hero-go">{t('programs.open')}</span>
      </a>
    {/if}

    {#if filter !== 'templates'}
      {#if mine.length > (active ? 1 : 0) || !mine.length}<h2>{t('programs.mine')}</h2>{/if}
      {#if mine.length}
        <ul class="rows fit">{#each mine.filter((p) => p !== active) as p (p.id)}{@render row(p)}{/each}</ul>
      {:else if !q}
        <button type="button" class="add-first" onclick={() => (creating = true)}>
          <Icon name="plus" size={18} /> {t('programs.emptyMine')}
        </button>
      {:else}
        <p class="muted">{t('programs.noMatch')}</p>
      {/if}
    {/if}

    {#if filter !== 'mine'}
      <h2>{t('programs.templates')}</h2>
      {#if templates.length}
        <ul class="rows fit">{#each templates as p (p.id)}{@render row(p)}{/each}</ul>
      {:else if q}
        <p class="muted">{t('programs.noMatch')}</p>
      {/if}
    {/if}
  {/if}
</main>

{#if creating && data}
  <NewProgramSheet templates={data.templates} onclose={() => (creating = false)} />
{/if}

<AppNav />

<style>
  .hero {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.35rem 0.75rem;
    margin: 1rem 0 0.5rem;
    padding: 1rem;
    border-radius: var(--radius-card);
    background: radial-gradient(90% 120% at 100% 0%, rgb(var(--accent-rgb) / 0.2), transparent 60%), var(--surface);
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.3);
    color: var(--text);
    text-decoration: none;
  }
  .hero > :not(.hero-thumb) {
    grid-column: 1;
  }
  @container fit (max-width: 14rem) {
    .hero > :not(.hero-thumb) {
      grid-column: 1 / -1;
    }
  }
  .hero .lab {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    color: var(--accent-hi);
    font-size: var(--t-xs);
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .hero-name {
    font-size: 1.75rem;
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.1;
  }
  .hero-thumb {
    grid-column: 2;
    grid-row: 1 / 4;
    align-self: center;
    transform: scale(1.1);
    transform-origin: right center;
  }
  .hero-go {
    grid-column: 1 / -1 !important;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    margin-top: 0.5rem;
    border-radius: 999px;
    background: var(--surface-hi);
    font-weight: 600;
    text-align: center;
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .search {
    position: relative;
    display: flex;
    align-items: center;
    color: var(--muted);
  }
  .search :global(svg) {
    position: absolute;
    left: min(0.85rem, 14px);
  }
  .search input {
    flex: 1;
    min-height: 44px;
    padding-left: min(2.6rem, 44px);
    text-overflow: ellipsis;
    border-radius: 999px;
  }
  .chips {
    display: flex;
    gap: 0.4rem;
    overflow-x: auto;
    margin: 0.75rem -1rem 0;
    padding: 0 1rem;
    scrollbar-width: none;
  }
  .wait {
    margin-top: 1rem;
  }
  .chips::-webkit-scrollbar {
    display: none;
  }
  .chips .chip {
    flex: none;
    text-decoration: none;
  }
  .rows {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.25rem;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    min-height: 76px;
    padding: 0.35rem 0;
    border-radius: var(--radius);
    color: var(--text);
    text-decoration: none;
    transition: background-color 160ms var(--ease);
  }
  .row:active {
    background: var(--surface);
  }
  .row > :global(svg:last-child) {
    flex: none;
    color: var(--faint);
  }
  .grow {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 0.15rem;
  }
  .grow strong {
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .grow .muted {
    font-size: var(--t-sm);
  }
  .active {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--accent-hi);
    font-size: var(--t-xs);
    font-weight: 600;
  }
  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
  }
  .add-first {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    min-height: 56px;
    background: none;
    box-shadow: 0 0 0 1px var(--line) inset;
    color: var(--muted);
    font-size: var(--t-sm);
  }
</style>
