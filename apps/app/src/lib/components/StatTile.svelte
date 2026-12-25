<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import CountUp from '#lib/components/CountUp.svelte';
  import { dateLocale } from '#lib/i18n';
  import { fixedNumber } from '#lib/number-format';

  /**
   * The one Tablero stat tile (DR-0037): a muted caption over one big number, unit small and muted.
   * `tone="ember"` marks data and records. Numbers count up unless `count` is false. With `href` or
   * `onclick` the tile is a link or button. Children render under the number. `inset` is for tiles that sit inside a card.
   */
  let {
    label,
    value,
    unit,
    tone = 'default',
    size = 'md',
    wide = false,
    inset = false,
    decimals = 0,
    count = true,
    duration,
    href,
    onclick,
    ariaLabel,
    children,
    ...rest
  }: {
    label: string;
    value: number | string;
    unit?: string;
    tone?: 'default' | 'ember';
    size?: 'sm' | 'md' | 'lg';
    wide?: boolean;
    inset?: boolean;
    decimals?: number;
    count?: boolean;
    duration?: number;
    href?: string;
    onclick?: (e: MouseEvent) => void;
    ariaLabel?: string;
    /** Extra content under the number (a delta, a mini chart). */
    children?: Snippet;
  } & Omit<HTMLAttributes<HTMLElement>, 'children' | 'onclick'> = $props();

  /** Length of the figure as written: a small tile sizes it to stay on one line. */
  const chars = $derived(
    (typeof value === 'number' ? fixedNumber(value, dateLocale(), decimals) : value).length,
  );
</script>

{#snippet body()}
  <span class="k">{label}</span>
  <span class="v" class:ember={tone === 'ember'} style:--chars={chars || 1}
    >{#if typeof value === 'number' && count}<CountUp {value} {decimals} {duration} />{:else}{value}{/if}{#if unit}<small>{unit}</small>{/if}</span
  >
  {@render children?.()}
{/snippet}

{#if href}
  <a class="stat {size}" class:wide class:inset {href} aria-label={ariaLabel} {...rest}>{@render body()}</a>
{:else if onclick}
  <button type="button" class="stat {size}" class:wide class:inset {onclick} aria-label={ariaLabel} {...rest}>{@render body()}</button>
{:else}
  <div class="stat {size}" class:wide class:inset {...rest}>{@render body()}</div>
{/if}

<style>
  .stat {
    display: grid;
    align-content: start;
    /* The number is sized to its tile: "11.520" or "25:00" gets smaller, with large text too, instead of breaking in two. */
    container-type: inline-size;
    gap: 0.35rem;
    min-width: 0;
    padding: 0.875rem;
    border: 0;
    border-radius: var(--radius-card);
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line);
    color: var(--text);
    font: inherit;
    text-align: left;
    text-decoration: none;
    transition: background-color 160ms var(--ease);
  }
  a.stat:active,
  button.stat:active {
    background: var(--surface-hi);
  }
  .stat.inset {
    background: var(--surface-hi);
    box-shadow: none;
  }
  a.stat.inset:active,
  button.stat.inset:active {
    background: var(--raised);
  }
  .stat.wide {
    grid-column: 1 / -1;
  }
  .k {
    color: var(--muted);
    font-size: var(--t-xs);
  }
  .v {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0.3rem;
    font-size: clamp(1rem, 100cqi / (var(--chars) * 0.6), 2.25rem);
    font-weight: 600;
    line-height: 1;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .sm .v {
    font-size: clamp(1rem, 100cqi / (var(--chars) * 0.6), 1.625rem);
  }
  .lg .v {
    font-size: clamp(1rem, 100cqi / (var(--chars) * 0.6), 3rem);
  }
  /* The unit moves to the next line whole, never letter by letter. */
  .v small {
    overflow-wrap: normal;
    color: var(--muted);
    font-size: var(--t-base);
    font-weight: 500;
    letter-spacing: 0;
  }
  .sm .v small {
    font-size: var(--t-xs);
  }
  .ember {
    color: var(--ember);
  }
</style>
