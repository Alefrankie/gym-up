<script lang="ts">
  import type { Snippet } from 'svelte';

  /**
   * The one running-time line (DR-0037): label, time, quiet text controls and a thin bar. `part` (0..1) is the filled
   * share: a rest empties it, a set done by time fills it. `card` is the boxed look for a place of its own.
   */
  let { label, time, part, card = false, ember = false, children }: { label: string; time: string; part: number; card?: boolean; ember?: boolean; children: Snippet } = $props();
</script>

<div class="line" class:card class:ember role="timer" aria-label={`${label} ${time}`} style:--part={part}>
  <span class="il">{label}</span>
  <strong class="it">{time}</strong>
  <span class="ic">{@render children()}</span>
  <span class="ib" aria-hidden="true"></span>
</div>

<style>
  .line {
    position: relative;
    display: flex;
    /* Large text: the controls drop to a second line instead of leaving the card. */
    flex-wrap: wrap;
    align-items: center;
    gap: 0 0.5rem;
    min-height: 40px;
    padding-bottom: 0.4rem;
  }
  .il {
    color: var(--muted);
    font-size: var(--t-xs);
    font-weight: 500;
  }
  .it {
    color: var(--accent-hi);
    font-size: 1.0625rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .line.ember .it {
    color: var(--ember);
  }
  .ic {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.25rem;
    margin-left: auto;
  }
  .ic :global(button) {
    min-height: 36px;
    min-width: 44px;
    padding: 0 0.4rem;
    background: none;
    box-shadow: none;
    color: var(--muted);
    font-size: var(--t-sm);
    font-weight: 500;
  }
  .ib {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 2px;
    border-radius: 1px;
    background: rgb(255 255 255 / 0.07);
    overflow: hidden;
  }
  .ib::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--accent);
    transform: scaleX(var(--part));
    transform-origin: left;
    transition: transform 0.25s linear;
  }
  .line.card {
    padding: 0.55rem 0.9rem 0.85rem;
    border-radius: var(--radius-lg);
    background: color-mix(in oklab, var(--accent) 9%, var(--surface));
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.3);
    overflow: hidden;
  }
  .card .ib {
    left: 0.9rem;
    right: 0.9rem;
    bottom: 0.55rem;
  }
  .card .it {
    font-size: 1.375rem;
  }
</style>
