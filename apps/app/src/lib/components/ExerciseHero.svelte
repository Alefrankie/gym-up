<script lang="ts">
  import type { Snippet } from 'svelte';
  import { t } from '#lib/i18n';
  import Icon from './Icon.svelte';
  import MuscleFigure from './MuscleFigure.svelte';
  import TechniqueSheet from './TechniqueSheet.svelte';

  /**
   * The one exercise header (DR-0037 variant 3): the bust figure is the background, the name in front with a meta
   * line above and below, and "Technique ›" opening the shared TechniqueSheet. Used by the workout exercise screen
   * and the exercise detail (library, routine), so both look and behave the same.
   */
  let {
    exerciseId,
    name,
    primary,
    secondary = [],
    step,
    top,
    bottom,
    children,
    inset = false,
  }: {
    /** Under a screen's own top bar: a rounded block in the content instead of bleeding to the top edge. */
    inset?: boolean;
    exerciseId: string;
    name: string;
    primary: string;
    secondary?: string[];
    /** Small pill in the corner, e.g. "Exercise 2 of 5". */
    step?: string;
    top?: string;
    bottom?: Snippet;
    children?: Snippet;
  } = $props();

  let techOpen = $state(false);
</script>

<section class="hero" class:inset aria-label={name}>
  <span class="hfig" aria-hidden="true"><MuscleFigure {primary} {secondary} size={120} /></span>
  {#if step}<span class="step">{step}</span>{/if}
  <div class="htext">
    {#if top}<span class="hmeta">{top}</span>{/if}
    <h1>{name}</h1>
    {#if bottom}<span class="hmeta">{@render bottom()}</span>{/if}
    {@render children?.()}
  </div>
  <button type="button" class="tech" onclick={() => (techOpen = true)}>{t('workout.technique')} <Icon name="right" size={14} /></button>
</section>

{#if techOpen}<TechniqueSheet {exerciseId} {name} onclose={() => (techOpen = false)} />{/if}

<style>
  .hero {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    min-height: 168px;
    margin: calc(-1 * (env(safe-area-inset-top) + 0.75rem)) -1rem 0.75rem;
    padding: calc(env(safe-area-inset-top) + 2.75rem) 1rem 1rem;
    background: radial-gradient(70% 90% at 85% 35%, rgb(var(--accent-rgb) / 0.3), transparent 70%), linear-gradient(180deg, var(--hero-top), var(--bg));
  }
  .hero.inset {
    margin: 0 0 0.75rem;
    padding: 1rem;
    border-radius: var(--radius-card);
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.22);
  }
  .hfig {
    position: absolute;
    right: -6px;
    top: calc(env(safe-area-inset-top) + 0.25rem);
  }
  .step {
    position: absolute;
    left: 1rem;
    top: calc(env(safe-area-inset-top) + 1rem);
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.07);
    color: var(--muted);
    font-size: var(--t-xs);
    font-weight: 600;
  }
  .htext {
    position: relative;
    display: grid;
    gap: 0.25rem;
    max-width: 62%;
  }
  .htext h1 {
    margin: 0;
    font-size: 1.75rem;
    line-height: 1.08;
    text-shadow: 0 2px 12px rgb(0 0 0 / 0.5);
  }
  .hmeta {
    color: var(--muted);
    font-size: var(--t-sm);
  }
  .hmeta :global(b) {
    color: var(--ember);
    font-weight: 600;
  }
  .htext :global(.hlink) {
    color: var(--accent-hi);
    font-size: var(--t-sm);
  }
  .tech {
    position: absolute;
    right: 1rem;
    bottom: 1rem;
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
    min-height: 36px;
    padding: 0 0.75rem;
    border-radius: 999px;
    background: rgb(15 14 13 / 0.7);
    -webkit-backdrop-filter: blur(8px);
    backdrop-filter: blur(8px);
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.35);
    color: var(--accent-hi);
    font-size: var(--t-sm);
    font-weight: 600;
  }
</style>
