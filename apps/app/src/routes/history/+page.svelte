<script lang="ts">
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { t, dateLocale, tn } from '#lib/i18n';
  import { onMount } from 'svelte';
  import { workoutHistoryResponseSchema, type WorkoutHistoryResponse } from '@gym-up/contracts';
  import { ApiRequestError, NetworkError } from '#lib/api/client';
  import { cachedGet } from '#lib/offline/cache';
  import { session } from '#lib/session';
  import { bodyWeightKg } from '#lib/workout-math';
  import { formatCompactDuration, formatMonthVolume, groupHistoryByMonth } from '#lib/history-month';
  import AppNav from '#lib/components/AppNav.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import WorkoutHistoryRow from '#lib/components/WorkoutHistoryRow.svelte';

  let history = $state<WorkoutHistoryResponse | null>(null);
  let page = $state(1);
  let error = $state<string | null>(null);
  let stale = $state(false);

  async function load(p: number) {
    error = null;
    try {
      const res = await cachedGet(`/workouts?page=${p}`, workoutHistoryResponseSchema, {
        onCached: (c) => ((history = c.data), (page = p)),
      });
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

  const months = $derived(
    history ? groupHistoryByMonth(history.items, { locale: dateLocale(), bodyWeightKg: bodyWeightKg() }) : [],
  );

  function shortDay(isoDate: string): string {
    return new Date(isoDate)
      .toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })
      .replaceAll('.', '');
  }
</script>

<main>
  <h1>{t('history.title')}</h1>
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
    {#each months as g (g.key)}
      {@const monthVol = formatMonthVolume(g.totalVolume, dateLocale())}
      <section class="month">
        <header class="m-hero">
          <div class="mh-top">
            <h2 class="lab">{g.label}</h2>
            <span class="mh-pill">{tn('progress.workouts', g.items.length)}</span>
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
                  title={`${d.day} ${g.shortMonth}${d.volume > 0 ? ` · ${Math.round(d.volume).toLocaleString(dateLocale())} kg` : ''}`}
                ></i>
              {/each}
            </div>
            <div class="pulse-cap">
              <span>1 {g.shortMonth}</span>
              {#if g.peakItem}
                <span class="peak-cap">
                  {t('history.peakSummary', {
                    volume: Math.round(g.peakItem.totalVolume).toLocaleString(dateLocale()),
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
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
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

  .pager .muted {
    font-size: var(--t-sm);
  }
</style>
