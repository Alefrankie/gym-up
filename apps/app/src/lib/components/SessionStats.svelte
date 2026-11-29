<script lang="ts">
  import StatTile from '#lib/components/StatTile.svelte';
  import { t } from '#lib/i18n';
  import { formatDuration, formatRest } from '#lib/workout-math';

  /**
   * What a session added up to, as Tablero tiles (DR-0037): one number per tile, white by default,
   * amber for volume and records (data), units small and muted. Duration is included when the screen
   * does not already show it large.
   */
  let {
    seconds = null,
    sets,
    volume,
    unit,
    kcal,
    records = null,
    rest = null,
  }: {
    seconds?: number | null;
    sets: number;
    volume: number;
    unit: string;
    kcal: number | null;
    records?: number | null;
    rest?: { avg: number; median: number } | null;
  } = $props();
</script>

<section class="stats">
  {#if seconds != null}
    <StatTile label={t('finish.duration')} value={formatDuration(seconds)} />
  {/if}
  <StatTile label={t('summary.volume')} value={volume} {unit} tone="ember" size="lg" wide duration={900} />
  <StatTile label={t('finish.sets')} value={sets} />
  <StatTile label={t('summary.energy')} value={kcal ? kcal : '—'} unit="kcal" count={false} />
  {#if records}
    <StatTile label={t('summary.records')} value={records} tone="ember" count={false} />
  {/if}
  {#if rest}
    <StatTile label={t('summary.avgRest')} value={formatRest(rest.avg)} />
    <StatTile label={t('summary.medianRest')} value={formatRest(rest.median)} />
  {/if}
</section>

<style>
  .stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.625rem;
    margin: 0.75rem 0 1rem;
  }
</style>
