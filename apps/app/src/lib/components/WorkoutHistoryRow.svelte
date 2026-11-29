<script lang="ts">
  import type { WorkoutHistoryItemDto } from '@gym-up/contracts';
  import { dateLocale, t, tn } from '#lib/i18n';
  import { estimateKcal, formatDuration } from '#lib/workout-math';
  import SetTypeBadge from './SetTypeBadge.svelte';

  /** One past workout: when, which routine, how many exercises, its volume and any warm-up / drop / failure sets. */
  /** `compact`: Home's short list (name, day and exercises, volume); History keeps the full detail. */
  let { item, compact = false }: { item: WorkoutHistoryItemDto; compact?: boolean } = $props();
  const date = $derived(new Date(item.workoutDate).toLocaleDateString(dateLocale(), { weekday: 'short', day: 'numeric', month: 'short' }).replaceAll('.', ''));
</script>

<a class="row" class:compact href={`/workout/${item.id}`}>
  <span class="grow">
    <strong>{item.routineDayName} {#if item.status === 'in_progress' && !compact}<span class="badge">{t('workout.inProgress')}</span>{/if}</strong>
    <span class="muted meta">{#if compact && item.status === 'in_progress'}<span class="live">{t('workout.inProgress')}</span>{' · '}{/if}{date} · {tn('workout.exerciseCount', item.exerciseCount)}</span>
    <!-- A duration over 6 h is a session left open, not training time: it would print absurd calories. -->
    {#if !compact && item.durationSeconds && item.durationSeconds < 6 * 3600}
      <span class="muted meta">{formatDuration(item.durationSeconds)} · <span class="kcal">≈ {estimateKcal(item.durationSeconds)} kcal</span></span>
    {/if}
    {#if !compact && (item.warmupSets || item.dropSets || item.failureSets)}
      <span class="kinds">
        {#if item.warmupSets}<span class="kind"><SetTypeBadge type="warmup" />{item.warmupSets}</span>{/if}
        {#if item.dropSets}<span class="kind"><SetTypeBadge type="drop" />{item.dropSets}</span>{/if}
        {#if item.failureSets}<span class="kind"><SetTypeBadge type="failure" />{item.failureSets}</span>{/if}
      </span>
    {/if}
  </span>
  {#if item.status !== 'in_progress'}<span class="vol"><b>{Math.round(item.totalVolume).toLocaleString(dateLocale())}</b> kg</span>{/if}
</a>

<style>
  .compact .vol,
  .compact .vol b {
    color: var(--text);
    font-size: 1.375rem;
    font-weight: 600;
  }
  .live {
    color: var(--accent-hi);
    font-weight: 500;
  }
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
    opacity: 0.7;
  }
  .grow {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 0.1rem;
  }
  strong {
    font-weight: 500;
  }
  .meta {
    font-size: var(--t-sm);
  }
  .kcal {
    color: var(--ember);
  }
  .vol {
    color: var(--faint);
    font-size: var(--t-xs);
    white-space: nowrap;
  }
  .vol b {
    font-size: 1.375rem;
    letter-spacing: -0.01em;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    color: var(--text);
  }
  .kinds {
    display: flex;
    gap: 0.25rem;
    margin-top: 0.2rem;
  }
  .kind {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.05rem 0.4rem 0.05rem 0.15rem;
    border-radius: 6px;
    background: var(--surface-hi);
    font-size: var(--t-xs);
  }
</style>
