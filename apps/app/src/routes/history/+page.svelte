<script lang="ts">
  import LoadError from '#lib/components/LoadError.svelte';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { t, dateLocale, tn } from '#lib/i18n';
  import { onMount } from 'svelte';
  import { workoutExportResponseSchema, workoutHistoryResponseSchema, type WorkoutHistoryResponse } from '@gym-up/contracts';
  import { api, ApiRequestError, NetworkError } from '#lib/api/client';
  import { cachedGet } from '#lib/offline/cache';
  import { session } from '#lib/session';
  import { bodyWeightKg } from '#lib/workout-math';
  import { volumeText, weightUnit } from '#lib/weight';
  import { downloadTextFile, formatHistoryCsv, formatHistoryJson } from '#lib/export-history';
  import { localDay } from '#lib/dates';
  import { formatCompactDuration, formatMonthVolume, groupHistoryByMonth } from '#lib/history-month';
  import BackLink from '#lib/components/BackLink.svelte';
  import AppNav from '#lib/components/AppNav.svelte';
  import FirstStep from '#lib/components/FirstStep.svelte';
  import IconButton from '#lib/components/IconButton.svelte';
  import Sheet from '#lib/components/Sheet.svelte';
  import WorkoutHistoryRow from '#lib/components/WorkoutHistoryRow.svelte';

  /** Pages loaded so far, newest first; scrolling down adds the next one. */
  let pages = $state<WorkoutHistoryResponse[]>([]);
  let loadingMore = $state(false);
  let moreError = $state(false);
  let error = $state<string | null>(null);
  let stale = $state(false);
  let exporting = $state(false);
  let exportFormat = $state<'csv' | 'json'>('csv');
  let exportBusy = $state(false);
  let exportError = $state<string | null>(null);

  async function runExport() {
    if (exportBusy) return;
    exportBusy = true;
    exportError = null;
    try {
      const data = await api('/workouts/export', { schema: workoutExportResponseSchema, timeoutMs: 20_000 });
      const unit = weightUnit();
      const stamp = localDay();
      if (exportFormat === 'csv') {
        downloadTextFile(`gym-up-history-${stamp}.csv`, formatHistoryCsv(data.rows, unit), 'text/csv;charset=utf-8');
      } else {
        downloadTextFile(`gym-up-history-${stamp}.json`, formatHistoryJson(data, unit), 'application/json;charset=utf-8');
      }
      exporting = false;
    } catch (e) {
      exportError = e instanceof NetworkError ? t('history.exportOffline') : e instanceof ApiRequestError ? e.message : t('history.exportError');
    } finally {
      exportBusy = false;
    }
  }

  const get = (p: number) =>
    cachedGet(`/workouts?page=${p}`, workoutHistoryResponseSchema, { onCached: (c) => (pages[p - 1] = c.data) });

  async function load() {
    error = null;
    try {
      const res = await get(1);
      pages[0] = res.data;
      stale = res.stale;
    } catch (e) {
      error =
        e instanceof NetworkError
          ? t('history.offlineEmpty')
          : e instanceof ApiRequestError
            ? e.message
            : t('history.loadError');
    }
  }

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    loadingMore = true;
    moreError = false;
    const next = pages.length + 1;
    try {
      const res = await get(next);
      pages[next - 1] = res.data;
      stale ||= res.stale;
    } catch {
      // A saved copy may already be on screen; then there is nothing to report.
      moreError = pages.length < next;
    } finally {
      loadingMore = false;
    }
  }

  onMount(async () => {
    if (await session.require()) await load();
  });

  const totalPages = $derived(pages.at(-1)?.totalPages ?? pages[0]?.totalPages ?? 0);
  const hasMore = $derived(pages.length > 0 && pages.length < totalPages);
  /** A workout finished since the first page loaded moves the later ones down: the same one may come twice. */
  const items = $derived([...new Map(pages.flatMap((p) => p.items).map((i) => [i.id, i])).values()]);

  const months = $derived(
    groupHistoryByMonth(items, { locale: dateLocale(), bodyWeightKg: bodyWeightKg() }),
  );
  /** The oldest month may continue on the next page; its totals wait until it is whole. */
  const shown = $derived(hasMore && !moreError && months.length > 1 ? months.slice(0, -1) : months);

  // Loads the next page a screen before its end. Watching again after each page covers a short one that leaves the end in view.
  let end = $state<HTMLElement>();
  $effect(() => {
    if (!end || loadingMore || moreError) return;
    if (months.length === 1) return void loadMore();
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && void loadMore(), { rootMargin: '800px' });
    observer.observe(end);
    return () => observer.disconnect();
  });

  function shortDay(isoDate: string): string {
    return new Date(isoDate)
      .toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })
      .replaceAll('.', '');
  }
</script>

<main>
  <BackLink href="/more" label={t('common.back')} anywhere />
  <header class="page-head">
    <h1>{t('history.title')}</h1>
    {#if items.length > 0}
      <IconButton icon="share" label={t('history.export')} onclick={() => ((exportError = null), (exporting = true))} />
    {/if}
  </header>
  {#if stale}<p class="muted">{t('history.stale')}</p>{/if}
  {#if error}<LoadError message={error} retry={!pages.length} />{/if}
  {#if !pages.length && !error}
    <Skeleton rows={7} tile={44} height={68} />
  {:else if pages.length && items.length === 0}
    <FirstStep icon="history" title={t('history.empty')} text={t('history.emptyText')} href="/dashboard" action={t('progress.firstGo')} />
  {:else if pages.length}
    {#each shown as g (g.key)}
      {@const monthVol = formatMonthVolume(g.totalVolume, dateLocale(), weightUnit())}
      <section class="month">
        <header class="m-hero">
          <div class="mh-top">
            <h2 class="lab">{g.label}</h2>
            {#if g.completed}<span class="mh-pill">{tn('progress.workouts', g.completed)}</span>{/if}
          </div>

          {#if g.totalVolume > 0 || g.totalDurationSeconds > 0}
            <div class="mh-nums">
              {#if g.totalVolume > 0}
                <span class="mh-big">{monthVol.value}<small>{monthVol.unit}</small></span>
              {/if}
              {#if g.totalDurationSeconds > 0}
                <span class="mh-sub">
                  {formatCompactDuration(g.totalDurationSeconds)} · ≈ {g.totalKcal.toLocaleString(dateLocale())} kcal
                </span>
              {/if}
            </div>
          {/if}

          <div class="pulse-wrap">
            <div
              class="pulse"
              style:--days={g.daysInMonth}
              role="img"
              aria-label={t('history.pulseLabel', { month: g.label, trained: g.trainedDays })}
            >
              {#each g.pulse as d (d.day)}
                <i
                  class="p-bar"
                  data-kind={d.kind}
                  style:height={d.pct ? `${d.pct}%` : undefined}
                  title={`${d.day} ${g.shortMonth}${d.volume > 0 ? ` · ${volumeText(d.volume)} ${weightUnit()}` : ''}`}
                ></i>
              {/each}
            </div>
            <div class="pulse-cap">
              <span>1 {g.shortMonth}</span>
              {#if g.peakItem}
                <span class="peak-cap">
                  {t('history.peakSummary', {
                    volume: volumeText(g.peakItem.totalVolume),
                    unit: weightUnit(),
                    date: shortDay(g.peakItem.workoutDate),
                  })}
                </span>
              {/if}
              <span>{g.daysInMonth} {g.shortMonth}</span>
            </div>
          </div>
        </header>

        <ul class="glist">
          {#each g.items as item (item.id)}
            <li>
              <WorkoutHistoryRow {item} maxVolume={g.maxVolume} isPeak={item.id === g.peakId} />
            </li>
          {/each}
        </ul>
      </section>
    {/each}

    {#if moreError}
      <div class="more-error" role="alert">
        <p class="error">{t('history.moreError')}</p>
        <button type="button" onclick={loadMore}>{t('sync.retry')}</button>
      </div>
    {:else if hasMore}
      <div class="more" bind:this={end}><Skeleton rows={3} tile={44} height={68} /></div>
    {/if}
  {/if}
</main>

<AppNav />

{#if exporting}
  <Sheet title={t('history.export')} onclose={() => !exportBusy && (exporting = false)}>
    <p class="muted exp-hint">{t('history.exportHint')}</p>
    <div class="exp-opts" role="radiogroup" aria-label={t('history.export')}>
      <button type="button" role="radio" aria-checked={exportFormat === 'csv'} class="exp-opt" class:on={exportFormat === 'csv'} onclick={() => (exportFormat = 'csv')}>
        <strong>{t('history.exportCsv')}</strong>
        <span class="muted">{t('history.exportCsvHint')}</span>
      </button>
      <button type="button" role="radio" aria-checked={exportFormat === 'json'} class="exp-opt" class:on={exportFormat === 'json'} onclick={() => (exportFormat = 'json')}>
        <strong>{t('history.exportJson')}</strong>
        <span class="muted">{t('history.exportJsonHint')}</span>
      </button>
    </div>
    {#if exportError}<p class="error" role="alert">{exportError}</p>{/if}
    <button type="button" class="primary exp-go" disabled={exportBusy} aria-busy={exportBusy} onclick={runExport}>
      {exportBusy ? t('history.exportBusy') : t('history.exportDownload')}
    </button>
  </Sheet>
{/if}

<style>
  .page-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }
  .exp-hint {
    margin: -0.25rem 0 0.9rem;
    font-size: var(--t-sm);
  }
  .exp-opts {
    display: grid;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }
  .exp-opt {
    display: grid;
    gap: 0.15rem;
    width: 100%;
    padding: 0.85rem 1rem;
    border: 0;
    border-radius: var(--radius-md);
    background: var(--surface-hi);
    box-shadow: inset 0 0 0 1px var(--line);
    color: var(--text);
    text-align: left;
  }
  .exp-opt.on {
    background: var(--accent-soft);
    box-shadow: inset 0 0 0 1.5px var(--accent);
  }
  .exp-opt strong {
    font-weight: 600;
  }
  .exp-opt .muted {
    font-size: var(--t-xs);
  }
  .exp-go {
    width: 100%;
    margin: 0;
  }
  .month {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.75rem;
    margin-top: 1rem;
    min-width: 0;
  }
  .month + .month {
    margin-top: 1.5rem;
  }

  /* Month pulse hero card (DR-0037 warm charcoal + accent radial glow) */
  .m-hero {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.65rem;
    min-width: 0;
    padding: 0.9rem 0.95rem;
    border-radius: var(--radius-card);
    background:
      radial-gradient(95% 130% at 100% 0%, rgb(var(--accent-rgb) / 0.18), transparent 60%),
      var(--surface);
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.28);
  }
  .mh-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem;
    min-width: 0;
  }
  .lab {
    margin: 0;
    color: var(--accent-hi);
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .mh-pill {
    font-size: var(--t-xs);
    font-weight: 600;
    padding: 0.2rem 0.6rem;
    border-radius: var(--radius-pill);
    background: var(--surface-hi);
    color: var(--text);
    box-shadow: inset 0 0 0 1px var(--line);
    white-space: nowrap;
  }
  .mh-nums {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
    min-width: 0;
  }
  .mh-big {
    font-size: 1.875rem;
    font-weight: 700;
    letter-spacing: -0.025em;
    color: var(--ember);
    line-height: 1;
  }
  .mh-big small {
    font-size: 0.95rem;
    font-weight: 500;
    color: var(--muted);
    margin-left: 0.15rem;
  }
  .mh-sub {
    font-size: 0.8rem;
    color: var(--muted);
  }

  .pulse-wrap {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.35rem;
    min-width: 0;
  }
  .pulse {
    height: 34px;
    min-width: 0;
    display: grid;
    grid-template-columns: repeat(var(--days, 30), minmax(0, 1fr));
    align-items: end;
    gap: 3px;
    padding-top: 4px;
  }
  .p-bar {
    display: block;
    min-width: 0;
    height: 18%;
    border-radius: 99px;
    background: var(--surface-hi);
  }
  .p-bar[data-kind='done'] {
    background: var(--done-edge);
  }
  .p-bar[data-kind='latest'] {
    background: var(--accent);
  }
  .p-bar[data-kind='peak'] {
    background: var(--ember);
    box-shadow: 0 0 8px rgb(255 190 92 / 0.45);
  }
  .pulse-cap {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    min-width: 0;
    font-size: 0.7rem;
    color: var(--faint);
  }
  .pulse-cap > span:first-child,
  .pulse-cap > span:last-child {
    flex: none;
    white-space: nowrap;
  }
  .peak-cap {
    min-width: 0;
    color: var(--ember);
    font-weight: 500;
    text-align: center;
    text-wrap: balance;
  }

  /* Grouped workout list container (DR-0037 inset-grouped surface) */
  .glist {
    margin: 0;
    padding: 0;
    min-width: 0;
    list-style: none;
    border-radius: var(--radius-card);
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line);
    overflow: hidden;
  }
  .glist li + li {
    border-top: 1px solid var(--line);
  }

  .more {
    margin-top: 1.5rem;
  }
  .more-error {
    display: grid;
    justify-items: center;
    gap: 0.75rem;
    margin-top: 1.5rem;
  }
  .more-error p {
    margin: 0;
  }
</style>
