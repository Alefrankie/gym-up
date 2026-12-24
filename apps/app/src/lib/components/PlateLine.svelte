<script lang="ts">
  import { t } from '#lib/i18n';
  import { BARS, barFor, loadBar, saveBar, sideText } from '#lib/plates';
  import { weightText, type WeightUnit } from '#lib/weight';
  import Dropdown from './Dropdown.svelte';
  import Icon from './Icon.svelte';

  /**
   * What to put on the bar for a weight (DR-0045): one end of the bar drawn with its plates, the plates of each
   * side in words, and the bar it counts on. Tapping it picks another bar, remembered per exercise on this device.
   */
  let { weight, unit, exerciseId }: { weight: number; unit: WeightUnit; exerciseId: string } = $props();

  let picked = $state<number | null>(null);
  $effect.pre(() => {
    picked = barFor(exerciseId, unit);
  });
  const bar = $derived(picked ?? barFor(exerciseId, unit));
  const loading = $derived(loadBar(weight, bar, unit));
  const heaviest = $derived(BARS[unit][0]!);
  const text = $derived(
    !loading ? t('workout.platesBelowBar') : loading.side.length ? t('workout.platesSide', { plates: sideText(loading.side, weightText) }) : t('workout.platesBarOnly'),
  );

  let open = $state(false);
  let trigger = $state<HTMLButtonElement>();

  function pick(value: string) {
    open = false;
    picked = Number(value);
    saveBar(exerciseId, unit, picked);
  }
</script>

<button bind:this={trigger} type="button" class="plates" aria-haspopup="listbox" aria-expanded={open} onclick={() => (open = !open)}>
  <span class="end" aria-hidden="true">
    {#each loading?.side ?? [] as p, i (i)}<i style:height={`${35 + 65 * Math.min(1, p / heaviest)}%`}></i>{/each}
  </span>
  <span class="words">
    <strong>{text}</strong>
    <small>{t('workout.bar', { n: weightText(bar), unit })}{#if loading?.short}{' · '}{t('workout.platesShort', { n: weightText(loading.short), unit })}{/if}</small>
  </span>
  <Icon name="down" size={18} />
</button>
{#if open && trigger}
  <Dropdown
    anchor={trigger}
    options={BARS[unit].map((b) => ({ value: String(b), label: t('workout.bar', { n: weightText(b), unit }) }))}
    selected={String(bar)}
    ariaLabel={t('workout.barPick')}
    onpick={pick}
    onclose={() => (open = false)}
  />
{/if}

<style>
  .plates {
    display: flex;
    align-items: center;
    gap: min(0.875rem, 14px);
    width: 100%;
    min-height: 60px;
    margin: 0.5rem 0 0;
    padding: 0.5rem min(0.875rem, 14px);
    border-radius: var(--radius-md);
    background: var(--surface);
    box-shadow: var(--shadow-card);
    color: var(--text);
    text-align: left;
  }
  .plates:active {
    background: var(--surface-hi);
  }
  .plates > :global(svg) {
    flex: none;
    color: var(--faint);
  }
  /* One end of the bar: the sleeve behind, the plates on it from the inside out. */
  .end {
    position: relative;
    flex: none;
    display: flex;
    align-items: center;
    gap: 2px;
    width: 52px;
    height: 40px;
    padding-left: 6px;
  }
  .end::before {
    content: '';
    position: absolute;
    inset: 50% 0 auto;
    height: 4px;
    margin-top: -2px;
    border-radius: 2px;
    background: var(--figure-iron-dim);
  }
  .end i {
    position: relative;
    flex: 0 1 7px;
    min-width: 2px;
    border-radius: 2px;
    background: var(--figure-iron);
  }
  .words {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 0.1rem;
    line-height: 1.3;
    font-variant-numeric: tabular-nums;
  }
  .words strong {
    font-size: var(--t-base);
    font-weight: 500;
  }
  .words small {
    color: var(--muted);
    font-size: var(--t-sm);
    font-weight: 400;
  }
</style>
