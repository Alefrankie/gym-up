<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';

  /**
   * The one progress ring (DR-0037): a --surface-hi track with an accent arc from the top, and the
   * children centred inside. `resting` follows a ticking countdown, so the arc moves linearly.
   * ARIA (role, label, value) is passed through to the wrapper.
   */
  let {
    value,
    size = 104,
    stroke = 9,
    resting = false,
    children,
    ...rest
  }: {
    /** 0..1 */
    value: number;
    size?: number;
    stroke?: number;
    resting?: boolean;
    children?: Snippet;
  } & Omit<HTMLAttributes<HTMLDivElement>, 'children'> = $props();

  /** Grows with very large text (from about 125 %), so the number inside keeps fitting. */
  const side = $derived(`max(${size}px, ${size / 20}rem)`);
  const c = $derived(size / 2);
  const r = $derived(size / 2 - stroke / 2 - 1.5);
  const C = $derived(2 * Math.PI * r);
  const arc = $derived(Math.max(0, Math.min(1, value || 0)) * C);
</script>

<div class="ring" class:resting style:width={side} style:height={side} {...rest}>
  <svg viewBox={`0 0 ${size} ${size}`} width="100%" height="100%" aria-hidden="true">
    <circle cx={c} cy={c} {r} class="track" stroke-width={stroke} />
    <circle cx={c} cy={c} {r} class="fill" stroke-width={stroke} stroke-dasharray={`${arc} ${C}`} transform={`rotate(-90 ${c} ${c})`} />
  </svg>
  {#if children}<span class="center">{@render children()}</span>{/if}
</div>

<style>
  .ring {
    position: relative;
    flex: none;
  }
  .track {
    fill: none;
    stroke: var(--surface-hi);
  }
  .fill {
    fill: none;
    stroke: var(--accent);
    stroke-linecap: round;
    transition: stroke-dasharray 600ms var(--ease);
  }
  .resting .fill {
    transition: stroke-dasharray 0.25s linear;
  }
  .center {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    text-align: center;
  }
</style>
