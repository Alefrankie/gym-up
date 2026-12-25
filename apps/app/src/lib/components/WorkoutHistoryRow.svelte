<script lang="ts">
  import { dayLabel } from '#lib/plan-names';
  import type { WorkoutHistoryItemDto } from '@gym-up/contracts';
  import { dateLocale, t, tn } from '#lib/i18n';
  import { estimateKcal } from '#lib/workout-math';
  import { sessionTotal } from '#lib/set-text';
  import { formatCompactDuration, isMeaningfulDuration } from '#lib/history-month';
  import Icon from './Icon.svelte';
  import SetTypeBadge from './SetTypeBadge.svelte';

  /** One past workout: when, which routine, how many exercises, its volume and any warm-up / drop / failure sets. */
  /** `compact`: Home's short list (name, day and exercises, volume); History uses the full date-stamp + volume bar layout. */
  let {
    item,
    compact = false,
    maxVolume = 0,
    isPeak = false,
  }: {
    item: WorkoutHistoryItemDto;
    compact?: boolean;
    maxVolume?: number;
    isPeak?: boolean;
  } = $props();

  const workoutDate = $derived(new Date(item.workoutDate));
  const date = $derived(
    workoutDate
      .toLocaleDateString(dateLocale(), { weekday: 'short', day: 'numeric', month: 'short' })
      .replaceAll('.', ''),
  );
  const dayNumber = $derived(workoutDate.getDate());
  const weekdayShort = $derived(
    workoutDate
      .toLocaleDateString(dateLocale(), { weekday: 'short' })
      .replaceAll('.', '')
      .slice(0, 3)
      .toUpperCase(),
  );
  const meaningfulDuration = $derived(isMeaningfulDuration(item.durationSeconds) ? item.durationSeconds : null);
  const total = $derived(item.status === 'in_progress' ? null : sessionTotal(item));
  const volPct = $derived(
    item.status !== 'in_progress' && maxVolume > 0 && item.totalVolume > 0
      ? Math.max(8, Math.min(100, Math.round((item.totalVolume / maxVolume) * 100)))
      : 0,
  );
  const hasKinds = $derived(Boolean(item.warmupSets || item.dropSets || item.failureSets));
</script>

{#if compact}
  <a class="row compact" href={`/workout/${item.id}`}>
    <span class="grow">
      <strong>{dayLabel(item.routineDayName)}</strong>
      <span class="muted meta">
        {#if item.status === 'in_progress'}<span class="live">{t('workout.inProgress')}</span>{' · '}{/if}{date} · {tn('workout.exerciseCount', item.exerciseCount)}
      </span>
    </span>
    {#if total}
      <span class="vol"><b>{total.value}</b> {total.unit}</span>
    {/if}
  </a>
{:else}
  <a
    class="row full"
    class:peak={isPeak}
    class:live-row={item.status === 'in_progress'}
    href={`/workout/${item.id}`}
  >
    <span class="dstamp" aria-hidden="true">
      <b>{dayNumber}</b>
      <small>{weekdayShort}</small>
    </span>

    <span class="wmid">
      <span class="wtop">
        <strong class="wname">{dayLabel(item.routineDayName)}</strong>
        {#if item.status === 'in_progress'}
          <span class="badge">{t('workout.inProgress')}</span>
        {:else if isPeak}
          <span class="peak-tag">★ {t('history.peak')}</span>
        {/if}
        {#if hasKinds}
          <span class="kinds">
            {#if item.warmupSets}<span class="kind"><SetTypeBadge type="warmup" />{item.warmupSets}</span>{/if}
            {#if item.dropSets}<span class="kind"><SetTypeBadge type="drop" />{item.dropSets}</span>{/if}
            {#if item.failureSets}<span class="kind"><SetTypeBadge type="failure" />{item.failureSets}</span>{/if}
          </span>
        {/if}
      </span>

      <span class="muted wmeta">
        <span class="sr-only">{date} · </span>{tn('workout.exerciseCount', item.exerciseCount)}{#if meaningfulDuration}
          {' · '}{formatCompactDuration(meaningfulDuration)}{' · '}<span class="kcal"
            >≈ {estimateKcal(meaningfulDuration).toLocaleString(dateLocale())} kcal</span
          >
        {/if}
      </span>

      {#if volPct > 0}
        <span class="vtrack" aria-hidden="true"><i style:width={`${volPct}%`}></i></span>
      {/if}
    </span>

    <span class="wright">
      {#if total}
        <span class="vol"><b>{total.value}</b> {total.unit}</span>
      {/if}
      <span class="chev" aria-hidden="true"><Icon name="right" size={16} /></span>
    </span>
  </a>
{/if}

<style>
  /* Compact variant (used on Home's recent workouts list) */
  .row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 64px;
    padding: 0.65rem 0;
    border-bottom: 1px solid var(--line);
    color: var(--text);
    text-decoration: none;
    transition: background-color 160ms var(--ease);
  }
  .row:active {
    opacity: 0.75;
  }
  .grow {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 0.1rem;
  }
  .row.compact {
    flex-wrap: wrap;
    gap: 0.2rem 0.75rem;
  }
  .compact .grow {
    flex: 1 1 8rem;
  }
  .compact strong {
    font-weight: 500;
  }
  .meta {
    font-size: var(--t-sm);
  }
  .live {
    color: var(--accent-hi);
    font-weight: 500;
  }
  .compact .vol,
  .compact .vol b {
    color: var(--text);
    font-size: 1.375rem;
    font-weight: 600;
  }

  /* Full variant (History screen: date stamp + relative volume bar + peak highlight) */
  .row.full {
    flex-wrap: wrap;
    gap: 0.5rem 0.7rem;
    min-height: 70px;
    padding: 0.75rem 0.8rem;
    border-bottom: 0;
  }
  .row.full:active {
    opacity: 1;
    background: var(--surface-hi);
  }
  .row.full.peak {
    background: radial-gradient(80% 140% at 100% 50%, rgb(255 190 92 / 0.09), transparent 65%);
  }
  .row.full.peak:active {
    background: var(--surface-hi);
  }

  .dstamp {
    flex: none;
    min-width: 44px;
    min-height: 46px;
    padding: 0 0.25rem;
    border-radius: 13px;
    background: var(--surface-hi);
    box-shadow: inset 0 0 0 1px var(--line);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    line-height: 1.05;
  }
  .dstamp b {
    font-size: 1.0625rem;
    font-weight: 700;
    color: var(--text);
  }
  .dstamp small {
    font-size: 0.6875rem;
    font-weight: 600;
    letter-spacing: 0.05em;
    color: var(--faint);
    margin-top: 1px;
  }
  .peak .dstamp {
    background: rgb(255 190 92 / 0.14);
    box-shadow: inset 0 0 0 1px rgb(255 190 92 / 0.4);
  }
  .peak .dstamp b,
  .peak .dstamp small {
    color: var(--ember);
  }
  .live-row .dstamp {
    background: var(--accent-soft);
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.45);
  }
  .live-row .dstamp b,
  .live-row .dstamp small {
    color: var(--accent-hi);
  }

  .wmid {
    flex: 1 1 6rem;
    min-width: 0;
    display: grid;
    gap: 0.18rem;
  }
  .wtop {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    flex-wrap: wrap;
  }
  .wname {
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text);
  }
  .peak-tag {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 0.06rem 0.45rem;
    border-radius: 999px;
    background: rgb(255 190 92 / 0.15);
    color: var(--ember);
    font-size: 0.6875rem;
    font-weight: 600;
    line-height: 1.3;
  }
  .wmeta {
    font-size: 0.8rem;
  }
  .kcal {
    color: var(--ember);
  }
  .vtrack {
    display: block;
    height: 3.5px;
    max-width: 160px;
    margin-top: 0.18rem;
    border-radius: 999px;
    background: var(--surface-hi);
    overflow: hidden;
  }
  .vtrack i {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--done-edge), var(--accent));
  }
  .peak .vtrack i {
    background: linear-gradient(90deg, var(--accent), var(--ember));
  }

  .wright {
    flex: none;
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }
  .vol {
    color: var(--faint);
    font-size: var(--t-xs);
    white-space: nowrap;
  }
  .vol b {
    font-size: 1.2rem;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    color: var(--text);
  }
  .peak .vol b {
    color: var(--ember);
  }
  .kinds {
    display: inline-flex;
    gap: 0.2rem;
  }
  .kind {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.04rem 0.35rem 0.04rem 0.12rem;
    border-radius: 6px;
    background: var(--surface-hi);
    font-size: 0.6875rem;
    font-weight: 500;
  }
</style>
