<script lang="ts">
  import { exerciseName } from '#lib/exercise-name';
  import Facts from './Facts.svelte';
  import type { RoutineExerciseDto, SetType } from '@gym-up/contracts';
  import { dateLocale, t, tn } from '#lib/i18n';
  import { toDisplay, weightText } from '#lib/weight';
  import { equipment } from '#lib/labels';
  import Icon from './Icon.svelte';
  import MuscleFigure from './MuscleFigure.svelte';
  import SetTypeBadge from './SetTypeBadge.svelte';
  import { loadText, targetText, timeText } from '#lib/set-text';
  import { groupSets } from '#lib/set-groups';
  import KebabButton from './KebabButton.svelte';

  let {
    ex,
    unit,
    href,
    onclick,
    progress,
    weight,
    sets,
    lines = false,
    onmenu,
    compact = false,
    inset = false,
  }: {
    ex: RoutineExerciseDto;
    unit: 'kg' | 'lbs';
    href?: string;
    /** Makes the row a button (e.g. start the workout on this exercise). */
    onclick?: () => void;
    /** Sets done out of total, when the workout is under way. */
    progress?: { done: number; total: number };
    /** What it is done with today, in `unit`. Without it, what the plan states, or else the last time's. */
    weight?: number;
    /** Logged sets to list under the name (summary of a workout). */
    sets?: { n: number; /** Time in seconds, on an exercise done by time. */ seconds?: number; /** Metres of a cardio set. */ distanceM?: number; reps: number; repsRight?: number | null; weight: number; body?: number | null; type: SetType; drops?: { reps: number; weight: number }[]; record?: boolean }[];
    /** Sets as chips ("14 × 15 kg", equal ones in a row joined as "· 3 sets") with the exercise volume under them: the finished-workout summary. */
    lines?: boolean;
    /** Opens the row's options; shows a ⋮ in place of the chevron. */
    onmenu?: () => void;
    /** Smaller tile so more of a long list fits (the workout in progress). */
    compact?: boolean;
    /** Row of a grouped list (`.list` / SortableRows `grouped`): the list's own row padding, no rounded press. */
    inset?: boolean;
  } = $props();

  const finished = $derived(!!progress && progress.total > 0 && progress.done >= progress.total);

  const load = $derived.by(() => {
    if (weight !== undefined) return weight;
    const kg = ex.sets?.find((s) => s.type !== 'warmup')?.weight ?? ex.last?.weight;
    return kg ? toDisplay(kg, unit) : 0;
  });

  type LoggedSet = NonNullable<typeof sets>[number];
  /** Reps of a set as read aloud: "10", or per side "I 10 / D 8" when a unilateral set's sides differ (DR-0040). */
  const repsText = (s: LoggedSet) =>
    s.seconds !== undefined ? timeText(s.seconds, unit, s.distanceM) : s.repsRight != null && s.repsRight !== s.reps ? `${t('workout.sideLeftShort')} ${s.reps} / ${t('workout.sideRightShort')} ${s.repsRight}` : String(s.reps);
  /** Both sides of a unilateral set count toward volume. */
  const setVolume = (s: LoggedSet) => (s.seconds !== undefined ? 0 : (s.reps + (s.repsRight ?? 0)) * s.weight + (s.drops ?? []).reduce((m, d) => m + d.reps * d.weight, 0));
  const volume = $derived(Math.round((sets ?? []).filter((s) => s.type !== 'warmup').reduce((n, s) => n + setVolume(s), 0)));
</script>

{#snippet inner()}
  <span class="tile" class:compact>
    <MuscleFigure primary={ex.muscleGroup} secondary={ex.secondaryMuscles ?? []} size={compact ? 34 : 46} />
  </span>
  <span class="body">
    <strong>{exerciseName(ex.exerciseName)}</strong>
    {#if sets?.length && lines}
      <span class="lines">
        {#each groupSets(sets) as { set: s, count } (s.n)}
          <span class="line" class:record={s.record}>{#if s.type !== 'normal'}<SetTypeBadge type={s.type} n={s.n} />{/if}{repsText(s)} {#if loadText(s.weight, s.body)}× {loadText(s.weight, s.body)} {unit}{:else if s.seconds === undefined}{tn('progress.repsUnit', s.reps)}{/if}{#if s.seconds === undefined && s.repsRight != null && s.repsRight === s.reps}{' · '}{t('workout.perSide')}{/if}{#each s.drops ?? [] as d} → {d.reps} × {weightText(d.weight)} {unit}{/each}{#if count > 1}<span class="count">· {tn('sets.count', count)}</span>{/if}{#if s.record}<span class="rec" title={t('workout.record')}><Icon name="flame" size={14} />{t('workout.record')}</span>{/if}</span>
        {/each}
        {#if volume}<span class="vol">{t('summary.exerciseVolume', { v: volume.toLocaleString(dateLocale()), unit })}</span>{/if}
      </span>
    {:else if sets?.length}
      <span class="sets">
        {#each sets as s (s.n)}
          <span class="set" class:record={s.record}><SetTypeBadge type={s.type} n={s.n} />{repsText(s)}{#if loadText(s.weight, s.body)}×{loadText(s.weight, s.body, '+')}{/if}{#each s.drops ?? [] as d}→{d.reps}×{weightText(d.weight)}{/each}{#if s.record}<Icon name="flame" size={12} />{/if}</span>
        {/each}
      </span>
    {:else}
      <span class="meta">
        <span class="setbars" aria-hidden="true">
          {#each Array.from({ length: Math.min(ex.targetSets, 5) }, (_, i) => i) as i (i)}<i></i>{/each}
        </span>
        <Facts of={[ex.equipment && equipment(ex.equipment), tn('sets.count', ex.targetSets), targetText(ex), load > 0 && `${weightText(load)} ${unit}`]} />
      </span>
    {/if}
  </span>
  {#if progress}
    <span class="prog" class:done={finished}>
      {progress.done}/{progress.total}
    </span>
  {:else if (href || onclick) && !onmenu}
    <span class="chev" aria-hidden="true"><Icon name="right" size={18} /></span>
  {/if}
{/snippet}

{#snippet main()}
  {#if href}
    <a class="row" class:inset {href} draggable="false">{@render inner()}</a>
  {:else if onclick}
    <button type="button" class="row" class:inset {onclick}>{@render inner()}</button>
  {:else}
    <div class="row" class:inset>{@render inner()}</div>
  {/if}
{/snippet}

{#if onmenu}
  <div class="with-menu">{@render main()}<KebabButton onclick={onmenu} /></div>
{:else}
  {@render main()}
{/if}

<style>
  /* DR-0037 summary: each set is a compact chip; the exercise volume closes the row in amber. */
  .lines {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-top: 0.35rem;
    color: var(--text);
    font-size: var(--t-sm);
    font-variant-numeric: tabular-nums;
  }
  .line {
    display: inline-flex;
    /* On a narrow screen the count drops under the set whole, instead of both breaking in two. */
    flex-wrap: wrap;
    align-items: center;
    gap: 0 0.25rem;
    min-height: 28px;
    padding: 0 0.5rem;
    border-radius: var(--radius-card);
    background: var(--surface-hi);
  }
  .count {
    color: var(--muted);
  }
  .line.record {
    background: color-mix(in srgb, var(--ember) 16%, var(--surface-hi));
    color: var(--ember);
    font-weight: 600;
  }
  .rec {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    margin-left: 0.4rem;
    padding: 0.05rem 0.45rem;
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--ember) 15%, transparent);
    color: var(--ember);
    font-size: var(--t-xs);
  }
  .set.record {
    color: var(--ember);
  }
  .lines .vol {
    flex-basis: 100%;
    margin-top: 0.15rem;
    color: var(--ember);
    font-weight: 600;
  }
  .setbars {
    display: inline-flex;
    gap: 2px;
    align-items: center;
    height: 12px;
    flex: none;
  }
  .setbars i {
    width: 3px;
    height: 12px;
    border-radius: 1px;
    background: var(--muted);
  }
  .sets {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
    margin-top: 0.15rem;
  }
  .set {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.1rem 0.4rem 0.1rem 0.15rem;
    border-radius: 6px;
    background: var(--surface-hi);
    color: var(--text);
    font-size: var(--t-xs);
    font-variant-numeric: tabular-nums;
  }
  .with-menu {
    display: flex;
    align-items: center;
  }
  .with-menu > .row {
    flex: 1;
    min-width: 0;
  }
  button.row {
    width: 100%;
    box-shadow: none;
    background: none;
    padding: 0.25rem 0;
    font: inherit;
    text-align: left;
  }
  .row {
    display: flex;
    align-items: center;
    gap: min(1rem, 4.5vw);
    min-height: 88px;
    padding: 0.25rem 0;
    border-radius: var(--radius);
    background: none;
    color: var(--text);
    text-decoration: none;
    transition: background-color 160ms var(--ease);
  }
  .row.inset {
    min-height: 0;
    padding: 0.75rem 0.9rem;
    border-radius: 0;
  }
  a.row:active,
  button.row:active:not(:disabled) {
    background: var(--surface-hi);
  }
  .tile {
    flex: none;
    display: grid;
    place-items: center;
    width: 64px;
    height: 80px;
    border-radius: var(--radius);
    background: var(--surface-hi);
    overflow: hidden;
  }
  .tile.compact {
    width: 48px;
    height: 56px;
  }
  .row:has(.tile.compact) {
    min-height: 64px;
    gap: 0.75rem;
  }
  .body {
    flex: 1;
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.2rem;
  }
  strong {
    font-size: var(--t-base);
    font-weight: 550;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 0.35rem;
    overflow-wrap: anywhere;
    color: var(--muted);
    font-size: var(--t-sm);
  }
  .meta > :global(.facts) {
    flex: 1 1 5em;
  }
  /* With very large text the count goes under the name, which keeps the width its words need. */
  .row:has(.prog) {
    flex-wrap: wrap;
  }
  .row:has(.prog) .body {
    flex-basis: 4.75rem;
  }
  .row > :global(svg:last-child) {
    flex: none;
    color: var(--faint);
  }
  .prog {
    flex: none;
    display: grid;
    place-items: center;
    min-width: 2.25rem;
    margin-left: auto;
    color: var(--muted);
    font-size: 1.125rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  /* Design: a finished exercise reads "4/4" in green, its name dimmed. */
  .prog.done {
    color: var(--ok);
  }
  .row:has(.prog.done) strong {
    color: var(--muted);
  }
</style>
