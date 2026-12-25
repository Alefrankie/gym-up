<script lang="ts">
  import type { Snippet } from 'svelte';
  import { t } from '#lib/i18n';
  import { TYPE_LABELS, equipment, muscle, style } from '#lib/labels';
  import Icon from './Icon.svelte';
  import { movementFor } from '#lib/movement';
  import MovementFigure from './MovementFigure.svelte';
  import MuscleFigure from './MuscleFigure.svelte';
  import TechniqueSheet from './TechniqueSheet.svelte';

  /**
   * The one exercise header (DR-0037 variant 3): the bust figure is the background, the name in front with a meta
   * line above and below, and "Technique ›" opening the shared TechniqueSheet. Used by the workout exercise screen
   * and the exercise detail (library, routine), so both look and behave the same.
   */
  let {
    exercise,
    exerciseId,
    catalogName,
    equipmentSlug,
    name,
    primary,
    secondary = [],
    step,
    top,
    bottom,
    children,
    onreplace,
    inset = false,
  }: {
    /** Under a screen's own top bar: a rounded block in the content instead of bleeding to the top edge. */
    inset?: boolean;
    exercise?: {
      id: string;
      /** Catalog (English) name: picks the movement figure. */
      name?: string;
      primaryMuscle: string;
      secondaryMuscles: string[];
      equipment?: string;
      exerciseType?: string;
      styles?: string[];
    };
    exerciseId?: string;
    /** Catalog (English) name when `exercise` is not given: picks the movement figure. */
    catalogName?: string;
    /** Equipment slug when `exercise` is not given: picks what the movement figure holds. */
    equipmentSlug?: string;
    /** Display name, already localized. */
    name: string;
    primary?: string;
    secondary?: string[];
    /** Small pill in the corner, e.g. "Exercise 2 of 5". */
    step?: string;
    top?: string;
    bottom?: Snippet;
    children?: Snippet;
    /** Offers to swap the exercise, beside the technique: this is where its machine turns out to be taken. */
    onreplace?: () => void;
  } = $props();

  const resolvedId = $derived(exercise?.id ?? exerciseId ?? '');
  const resolvedPrimary = $derived(exercise?.primaryMuscle ?? primary ?? '');
  const resolvedSecondary = $derived(exercise?.secondaryMuscles ?? secondary);
  const movement = $derived(movementFor(exercise?.name ?? catalogName, { primary: resolvedPrimary, equipment: exercise?.equipment ?? equipmentSlug }));
  const resolvedTop = $derived(
    top ?? (exercise ? [muscle(exercise.primaryMuscle), exercise.equipment ? equipment(exercise.equipment) : null].filter(Boolean).join(' · ') : undefined),
  );
  const resolvedBottomText = $derived(
    !bottom && exercise
      ? [
          exercise.secondaryMuscles.length ? exercise.secondaryMuscles.map(muscle).join(', ') : null,
          exercise.exerciseType ? (TYPE_LABELS[exercise.exerciseType] ?? exercise.exerciseType) : null,
          exercise.styles?.length ? exercise.styles.map(style).join(', ') : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : '',
  );

  let techOpen = $state(false);
</script>

<section class="hero" class:inset class:moving={!!movement} aria-label={name}>
  <span class="hfig" class:moving={!!movement} aria-hidden="true">
    {#if movement}
      <MovementFigure {movement} size={150} animate />
    {:else}
      <MuscleFigure primary={resolvedPrimary} secondary={resolvedSecondary} size={120} />
    {/if}
  </span>
  {#if step}<span class="step">{step}</span>{/if}
  <div class="htext">
    {#if resolvedTop}<span class="hmeta">{resolvedTop}</span>{/if}
    <h1>{name}</h1>
    {#if bottom}
      <span class="hmeta">{@render bottom()}</span>
    {:else if resolvedBottomText}
      <span class="hmeta">{resolvedBottomText}</span>
    {/if}
    {@render children?.()}
  </div>
  <div class="acts">
    {#if onreplace}<button type="button" class="tech" onclick={onreplace}><Icon name="swap" size={14} /> {t('plan.replace')}</button>{/if}
    <button type="button" class="tech" onclick={() => (techOpen = true)}>{t('workout.technique')} <Icon name="right" size={14} /></button>
  </div>
</section>

{#if techOpen}<TechniqueSheet exerciseId={resolvedId} {name} onclose={() => (techOpen = false)} />{/if}

<style>
  .hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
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
  /* A whole body needs more height than the bust: the feet stay clear above "Technique". */
  .hero.moving {
    min-height: 212px;
  }
  .hfig.moving {
    right: 0;
  }
  .inset .hfig.moving {
    top: 0.25rem;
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
    grid-template-columns: minmax(0, max-content);
    gap: 0.25rem;
    max-width: max(62%, min(100%, 11rem));
  }
  .htext h1 {
    margin: 0;
    font-size: min(1.75rem, 12vw);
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
  /* Bottom right beside the text; with large text it takes its own line instead of covering it. */
  .acts {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-self: flex-end;
    gap: 0.5rem;
    margin-left: auto;
  }
  /* It looks 36px tall; the finger gets 44. */
  .tech::after {
    content: '';
    position: absolute;
    inset: -4px 0;
  }
  .tech {
    position: relative;
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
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
