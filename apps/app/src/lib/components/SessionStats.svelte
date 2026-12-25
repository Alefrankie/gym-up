<script lang="ts">
  import StatTile from '#lib/components/StatTile.svelte';
  import { t } from '#lib/i18n';
  import { distanceUnit, distanceValue } from '#lib/distance';
  import type { WeightUnit } from '#lib/weight';
  import { clock } from '#lib/timed';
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
    reps,
    timed = 0,
    distanceM = 0,
    unit,
    kcal,
    records = null,
    rest = null,
  }: {
    seconds?: number | null;
    sets: number;
    volume: number;
    /** Total reps: they lead when nothing was lifted, instead of "0 kg". */
    reps: number;
    /** Seconds of the sets done by time: they lead when the session was only those. */
    timed?: number;
    /** Metres covered in its cardio sets; no tile when none was noted. */
    distanceM?: number;
    unit: WeightUnit;
    kcal: number | null;
    records?: number | null;
    rest?: { avg: number; median: number } | null;
  } = $props();

  // An odd number of small tiles would leave a hole at the end: the first one takes the row, or shares the lead's when it is the only one.
  const smallTiles = $derived(1 + (distanceM ? 1 : 0) + (kcal ? 1 : 0) + (records ? 1 : 0) + (rest ? 2 : 0));
  const pair = $derived(smallTiles === 1);
</script>

<section class="stats">
  {#if seconds != null}
    <StatTile label={t('finish.duration')} value={formatDuration(seconds)} />
  {/if}
  {#if volume === 0 && !reps && timed}
    <StatTile label={t('summary.setTime')} value={clock(timed)} tone="ember" size="lg" wide={!pair} />
  {:else if volume > 0 || !reps}
    <StatTile label={t('summary.volume')} value={volume} {unit} tone="ember" size="lg" wide={!pair} duration={900} />
  {:else}
    <StatTile label={t('summary.reps')} value={reps} tone="ember" size="lg" wide={!pair} duration={900} />
  {/if}
  <StatTile label={t('finish.sets')} value={sets} size={pair ? 'lg' : 'md'} wide={!pair && smallTiles % 2 === 1} />
  {#if distanceM}
    <StatTile label={t('workout.distance')} value={distanceValue(distanceM, unit)} unit={distanceUnit(unit)} />
  {/if}
  {#if kcal}
    <StatTile label={t('summary.energy')} value={kcal} unit="kcal" count={false} />
  {/if}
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
