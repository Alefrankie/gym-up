<script lang="ts">
  import { dayLabel } from '#lib/plan-names';
  import ProgressBar from './ProgressBar.svelte';
  import { onMount } from 'svelte';
  import { getActiveWorkoutId, loadSnapshot, type WorkoutSnapshot } from '#lib/offline/workout-session';
  import { cancelWorkoutById } from '#lib/offline/start-workout';
  import { t } from '#lib/i18n';
  import { localDay, relativeDay } from '#lib/dates';
  import { leftOn, setsDone } from '#lib/offline/close-workout';
  import { askConfirm } from '#lib/confirm.svelte';
  import OverflowMenu from './OverflowMenu.svelte';
  import MuscleFigure from './MuscleFigure.svelte';
  import LiveDot from './LiveDot.svelte';
  import { exerciseName } from '#lib/exercise-name';

  /** The workout under way on this device, if any: what it is, how long it has run, and how to continue or drop it. */
  let { oncancelled }: { oncancelled?: () => void } = $props();

  let snap = $state<WorkoutSnapshot | null>(null);
  let now = $state(Date.now());
  let busy = $state(false);

  onMount(() => {
    void (async () => {
      const id = await getActiveWorkoutId();
      const s = id ? await loadSnapshot(id) : undefined;
      snap = s && s.status === 'in_progress' ? s : null;
    })();
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });

  const done = $derived(snap ? setsDone(snap) : 0);
  const total = $derived(snap ? snap.exercises.reduce((n, e) => n + e.targetSets, 0) : 0);
  // The first exercise with sets left: the card offers to continue straight into it.
  const next = $derived.by(() => {
    if (!snap) return null;
    const rows = snap.rows;
    return snap.exercises.find((e) => Object.entries(rows).filter(([k, r]) => k.startsWith(`${e.exerciseId}:`) && r.completed).length < e.targetSets) ?? null;
  });
  // Logged for another day, or left open for hours: nobody is training now, so no beating dot and no clock.
  const left = $derived(snap && leftOn(snap, now));
  // Forgotten on an earlier day: closing it comes first, since it stands where today's routine goes.
  const forgotten = $derived(!!snap && !snap.day && !!left && left !== localDay());
  const dropping = $derived(snap && { title: t('workout.cancelTitle', { name: dayLabel(snap.dayName) }), message: t('workout.cancelLoses'), confirmLabel: t('common.discardWorkout') });
  const elapsed = $derived.by(() => {
    if (!snap) return '';
    const s = Math.max(0, Math.floor((now - snap.startedAt) / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
  });

  async function cancel() {
    if (!snap) return;
    busy = true;
    await cancelWorkoutById(snap.workoutId);
    snap = null;
    busy = false;
    oncancelled?.();
  }
</script>

{#if snap}
  <div class="wrap fit">
    <a class="live" href={`/workout/${snap.workoutId}`} aria-label={t('workout.continueNamed', { name: dayLabel(snap.dayName) })}>
      <div class="top">
        {#if !left}<LiveDot />{/if}
        <span class="label">{t(left ? 'workout.unfinished' : 'workout.inProgress')}<span aria-hidden="true">{' ·'}</span></span>
        {#if left}
          <span class="time">{relativeDay(left, localDay())}</span>
        {:else}
          <span class="time" role="timer">{elapsed}</span>
        {/if}
      </div>
      <strong class="name">{dayLabel(snap.dayName)}</strong>
      <!-- The slot is always there, so the figure fades in place instead of pushing the card open. -->
      <span class="fig extra" aria-hidden="true"><MuscleFigure primary={next?.muscleGroup ?? ''} secondary={next?.secondaryMuscles ?? []} size={84} /></span>
      <span class="muted meta">{t('workout.setsOf', { done, total })}{#if next}{' · '}{t('workout.nextIs', { name: exerciseName(next.exerciseName) })}{/if}</span>
      <span class="bar"><ProgressBar value={total ? (done / total) * 100 : 0} /></span>
    </a>
    {#if forgotten && done}
      <a class="go" href={`/workout/${snap.workoutId}?finish`}>{t('workout.finish')}</a>
    {:else if forgotten}
      <button type="button" class="go drop" disabled={busy} onclick={async () => { if (dropping && (await askConfirm(dropping))) await cancel(); }}>{t('common.discardWorkout')}</button>
    {:else}
    <a class="go" href={next ? `/workout/${snap.workoutId}/${next.exerciseId}` : `/workout/${snap.workoutId}`}>
      {next ? t('workout.continueExercise', { name: exerciseName(next.exerciseName) }) : t('workout.continueNamed', { name: dayLabel(snap.dayName) })}
    </a>
    {/if}
    <div class="more"><OverflowMenu
      context={{ title: dayLabel(snap.dayName), done, total, detail: [t('workout.setsOf', { done, total }), snap.day ? null : t('workout.minutes', { n: Math.max(0, Math.floor((now - snap.startedAt) / 60000)) })].filter(Boolean).join(' · ') }}
      items={[{ label: t('workout.cancel'), icon: 'trash', danger: true, disabled: busy, confirm: dropping!, onselect: cancel }]}
    /></div>
  </div>
{/if}

<style>
  /* Design: text on the left, the figure on the right across the title rows. */
  .live {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .live > :not(.fig) {
    grid-column: 1;
  }
  @container fit (max-width: 14rem) {
    .live > :not(.fig) {
      grid-column: 1 / -1;
    }
  }
  .live > .bar {
    grid-column: 1 / -1;
  }
  .fig {
    width: 105px;
    height: 131px;
    grid-column: 2;
    grid-row: 1 / 4;
    align-self: center;
    margin: -0.5rem -0.25rem -0.5rem 0;
  }
  .go {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 50px;
    margin-top: 0.75rem;
    padding: 0.5rem 1rem;
    text-align: center;
    line-height: 1.2;
    /* A pill in one line; with several, corners that leave room for the words. */
    border-radius: min(999px, 26px);
    background: var(--accent);
    color: var(--accent-ink);
    font-weight: 600;
    text-decoration: none;
    transition: transform 140ms var(--ease), background-color 160ms var(--ease);
  }
  .go:active {
    transform: scale(0.98);
    background: var(--accent-hi);
  }
  /* Throwing it away is not the action to invite to. */
  .drop,
  .drop:active {
    width: 100%;
    border: 0;
    background: var(--surface-hi);
    color: var(--text);
  }
  .wrap {
    position: relative;
    margin: 0.5rem 0 1rem;
  }
  /* Sits inside Home's today tile, which draws the surface. */
  .live {
    display: grid;
    gap: 0.45rem;
    color: var(--text);
    text-decoration: none;
  }
  .live:active {
    background: var(--surface-hi);
  }
  .top {
    display: flex;
    /* With no room for both, the day goes under the state whole. */
    flex-wrap: wrap;
    align-items: center;
    gap: 0 0.4rem;
    font-size: var(--t-sm);
  }
  /* Design: "● EN CURSO · 24:13" as one orange label line. */
  .label,
  .time {
    white-space: nowrap;
    color: var(--accent-hi);
    font-size: var(--t-xs);
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    font-variant-numeric: tabular-nums;
  }
  .name {
    font-size: 2rem;
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.05;
  }
  .meta {
    font-size: var(--t-sm);
  }
  .more {
    position: absolute;
    top: -0.4rem;
    right: -0.4rem;
  }
  .top {
    padding-right: 2.75rem;
  }
</style>
