<script lang="ts">
  import type { Snippet } from 'svelte';
  import StatTile from './StatTile.svelte';
  import { dateLocale, t } from '#lib/i18n';
  import { labelStep } from '#lib/label-step';

  /**
   * An exercise's progress, one bar per session (DR-0037 variant 2): record, latest and session count as
   * tiles, then the last 12 sessions with the record in amber and the latest in the accent. The single
   * view of exercise progress, wherever it is shown. `controls` sits between the tiles and the bars.
   */
  let {
    values,
    dates,
    unit,
    label,
    controls,
    format,
  }: { values: number[]; dates: string[]; unit: string; label: string; controls?: Snippet; /** Writes a value that is not a plain number, such as a time; it carries its own unit. */ format?: (v: number) => string } = $props();

  const shown = $derived(values.slice(-12));
  const labels = $derived(
    dates.slice(-12).map((d) =>
      new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' }).replace('.', ''),
    ),
  );
  const best = $derived(Math.max(...values));
  /** Bars start at zero, as in the recent sessions: half the weight is half the height. */
  const top = $derived(Math.max(...shown));
  const latest = $derived(values.at(-1) ?? 0);
  const fmt = (v: number) => format?.(v) ?? v.toLocaleString(dateLocale(), { maximumFractionDigits: 2 });
  let width = $state(0);
  /** Twelve figures do not fit side by side on a phone, nor six with large text: only every n-th is written, the latest always. */
  const step = $derived(labelStep(width, shown.map(fmt), labels));
  const written = (i: number) => (shown.length - 1 - i) % step === 0;
  /** Decimals a figure needs, up to two: plates of 1.25 kg are real. */
  const decimals = (v: number) => (Number.isInteger(v) ? 0 : Number.isInteger(Math.round(v * 100) / 10) ? 1 : 2);
</script>

<div class="tiles">
  <StatTile label={t('progress.record')} value={format ? format(best) : best} decimals={decimals(best)} {unit} tone="ember" size="sm" inset />
  <StatTile label={t('progress.latest')} value={format ? format(latest) : latest} decimals={decimals(latest)} {unit} size="sm" inset />
  <StatTile label={t('progress.sessions')} value={values.length} size="sm" inset />
</div>
{@render controls?.()}
<div class="bars" bind:clientWidth={width} role="img" aria-label={`${label}: ${shown.map(fmt).join(', ')} ${unit}`}>
  {#each shown as v, i (i)}
    <span class="bar" class:rec={v === best} class:cur={i === shown.length - 1}>
      <b class:off={!written(i)}>{fmt(v)}</b>
      <i style:height={`${top > 0 ? Math.max(2, (v / top) * 100) : 2}%`}></i>
      <small class:off={!written(i)}>{labels[i]}</small>
    </span>
  {/each}
</div>
<div class="legend"><span><i class="rec"></i>{t('progress.record')}</span><span><i class="cur"></i>{t('progress.latest')}</span></div>

<style>
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 4.875rem), 1fr));
    gap: 0.5rem;
    margin: 0.5rem 0 0.75rem;
  }
  .bars {
    display: flex;
    align-items: stretch;
    gap: 8px;
    height: 200px;
    margin: 1rem 0 0.5rem;
  }
  .bar {
    flex: 1;
    display: grid;
    /* The bar keeps its share of the width; its label may be wider and stays centred over it. */
    grid-template: auto 1fr auto / minmax(0, 1fr);
    justify-items: center;
    gap: 0.3rem;
    min-width: 0;
  }
  /* Kept in the layout, so every bar stands on the same line. */
  .off {
    visibility: hidden;
  }
  .bar b {
    font-size: var(--t-xs);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .bar i {
    align-self: end;
    width: 100%;
    max-width: 3rem;
    border-radius: var(--radius) var(--radius) 6px 6px;
    background: var(--surface-hi);
    transition: height 500ms var(--ease);
  }
  .bar.rec b {
    color: var(--ember);
  }
  .bar.rec i {
    background: linear-gradient(var(--ember), color-mix(in oklab, var(--ember) 45%, var(--surface-hi)));
  }
  .bar.cur i {
    background: var(--accent);
  }
  .bar small {
    color: var(--muted);
    font-size: 0.6875rem;
    white-space: nowrap;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    margin-bottom: 0.75rem;
    color: var(--muted);
    font-size: var(--t-xs);
  }
  .legend i {
    display: inline-block;
    width: 10px;
    height: 10px;
    margin-right: 0.35rem;
    border-radius: 3px;
    vertical-align: -1px;
  }
  .legend i.rec {
    background: var(--ember);
  }
  .legend i.cur {
    background: var(--accent);
  }
</style>
