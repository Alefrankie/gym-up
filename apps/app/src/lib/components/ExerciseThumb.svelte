<script lang="ts">
  import { movementFor } from '#lib/movement';
  import { whenNear } from '#lib/near';
  import MovementFigure from './MovementFigure.svelte';
  import MuscleFigure from './MuscleFigure.svelte';

  /**
   * The exercise's tile in lists (DR-0041): the still end pose of its movement figure on its own backdrop, or the
   * muscle bust when the exercise has no movement pattern yet. Never animates.
   * A figure is about 70 elements and the catalog has hundreds of rows, so it is drawn only when its tile comes near the view.
   */
  let {
    name,
    primary,
    secondary = [],
    equipment,
    size = 48,
  }: {
    /** Catalog (English) name: picks the movement. */
    name: string;
    primary: string;
    secondary?: string[];
    /** Equipment slug: what the figure holds when the name has no hand-checked mapping. */
    equipment?: string;
    size?: number;
  } = $props();

  let near = $state(false);
  const movement = $derived(movementFor(name, { primary, equipment }));
</script>

<span class="thumb" style:--thumb={`${size}px`} aria-hidden="true" {@attach (el) => whenNear(el, () => (near = true))}>
  {#if !near}
    <!-- the empty tile keeps the row's size -->
  {:else if movement}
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
