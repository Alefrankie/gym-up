<script lang="ts">
  import { movementFor } from '#lib/movement';
  import MovementFigure from './MovementFigure.svelte';
  import MuscleFigure from './MuscleFigure.svelte';

  /**
   * The exercise's tile in lists (DR-0041): the still end pose of its movement figure on its own backdrop, or the
   * muscle bust when the exercise has no movement pattern yet. Never animates.
   */
  let {
    name,
    primary,
    secondary = [],
    size = 48,
  }: {
    /** Catalog (English) name: picks the movement. */
    name: string;
    primary: string;
    secondary?: string[];
    size?: number;
  } = $props();

  const movement = $derived(movementFor(name));
</script>

<span class="thumb" style:--thumb={`${size}px`} aria-hidden="true">
  {#if movement}
    <MovementFigure {movement} size={size} thumb />
  {:else}
    <MuscleFigure {primary} {secondary} size={Math.round(size * 0.5)} />
  {/if}
</span>

<style>
  .thumb {
    flex: none;
    display: grid;
    place-items: center;
    width: var(--thumb);
    height: var(--thumb);
    border-radius: var(--radius-sm);
    background: radial-gradient(90% 90% at 50% 40%, var(--figure-stage), var(--surface-hi));
    box-shadow: 0 0 0 1px var(--line) inset;
    overflow: hidden;
  }
</style>
