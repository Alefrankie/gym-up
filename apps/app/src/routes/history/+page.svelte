<script lang="ts">
  import type { WorkoutHistoryItemDto } from '@gym-up/contracts';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { t , dateLocale, tn} from '#lib/i18n';
  import { onMount } from 'svelte';
  import { workoutHistoryResponseSchema, type WorkoutHistoryResponse } from '@gym-up/contracts';
  import { ApiRequestError, NetworkError } from '#lib/api/client';
  import { cachedGet } from '#lib/offline/cache';
  import { session } from '#lib/session';
  import AppNav from '#lib/components/AppNav.svelte';
  import SyncBanner from '#lib/components/SyncBanner.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import WorkoutHistoryRow from '#lib/components/WorkoutHistoryRow.svelte';

  let history = $state<WorkoutHistoryResponse | null>(null);
  let page = $state(1);
  let error = $state<string | null>(null);
  let stale = $state(false);

  async function load(p: number) {
    error = null;
    try {
      const res = await cachedGet(`/workouts?page=${p}`, workoutHistoryResponseSchema, { onCached: (c) => ((history = c.data), (page = p)) });
      history = res.data;
      stale = res.stale;
      page = p;
    } catch (e) {
      error =
        e instanceof NetworkError
          ? t('history.offlineEmpty')
          : e instanceof ApiRequestError
            ? e.message
            : t('history.loadError');
    }
  }

  onMount(async () => {
    if (await session.require()) await load(1);
  });

  function byMonth(items: WorkoutHistoryItemDto[]) {
    const groups: { key: string; label: string; items: WorkoutHistoryItemDto[] }[] = [];
    for (const item of items) {
      const d = new Date(item.workoutDate);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      let g = groups.at(-1);
      if (!g || g.key !== key) {
        const label = d.toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric' });
        g = { key, label: label.charAt(0).toUpperCase() + label.slice(1), items: [] };
        groups.push(g);
      }
      g.items.push(item);
    }
    return groups;
  }
</script>

<main>
  <h1>{t('history.title')}</h1>
  <SyncBanner />
  {#if stale}<p class="muted">{t('history.stale')}</p>{/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if !history && !error}
    <Skeleton rows={7} tile={44} height={68} />
  {:else if history && history.items.length === 0}
    <section class="card empty">
      <Icon name="dumbbell" size={20} />
      <p>{t('history.empty')}</p>
      <a href="/dashboard">{t('history.startToday')}</a>
    </section>
  {:else if history}
    <!-- DR-0037: one list grouped by month, rows separated by a line (as on Home), not a card per workout. -->
    {#each byMonth(history.items) as g (g.key)}
      <section class="month">
        <h2>{g.label} <span class="muted">· {tn('progress.workouts', g.items.length)}</span></h2>
        <ul class="rows">
          {#each g.items as item (item.id)}<li><WorkoutHistoryRow {item} /></li>{/each}
        </ul>
      </section>
    {/each}
    {#if history.totalPages > 1}
      <div class="pager">
        <button disabled={page <= 1} onclick={() => load(page - 1)}>{t('history.prev')}</button>
        <span class="muted">{page} / {history.totalPages}</span>
        <button disabled={page >= history.totalPages} onclick={() => load(page + 1)}>{t('history.next')}</button>
      </div>
    {/if}
  {/if}
</main>

<AppNav />

<style>
  .month {
    margin-top: 1rem;
  }
  .month h2 {
    margin: 0 0 0.25rem;
    font-size: var(--t-md);
  }
  .month h2 .muted {
    font-size: var(--t-sm);
    font-weight: 400;
  }
  .rows {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .pager .muted {
    font-size: var(--t-sm);
  }
  .pager {
    margin-top: 0.5rem;
  }
</style>
