<script lang="ts">
  import { exerciseHistoryResponseSchema } from '@gym-up/contracts';
  import { dateLocale, t, tn } from '#lib/i18n';
  import { dayOf, daysSince } from '#lib/dates';
  import { cachedGet } from '#lib/offline/cache';
  import { toDisplay, weightText } from '#lib/weight';
  import { repsLabel, setText, timeText } from '#lib/set-text';
  import { clock } from '#lib/timed';
  import Icon from './Icon.svelte';

  /**
   * "Recent sessions" (DR-0037 variant 3), the one view of an exercise's recent history: the last session with all
   * its sets (best highlighted) when known, then older sessions with their heaviest set, the history the server keeps.
   * Links to the exercise's progress. Used by the workout exercise screen and the exercise detail.
   */
  let {
    exerciseId,
    unit,
    last = null,
    emptyNote = false,
  }: {
    exerciseId: string;
    unit: 'kg' | 'lbs';
    /** The last session's sets (kg), when the screen has them. */
    last?: { date: string; sets?: { weight: number; reps: number; seconds?: number; distanceM?: number }[] } | null;
    /** Say so when the exercise was never done, on a screen that would end there. */
    emptyNote?: boolean;
  } = $props();

  // `r` is what the day counts besides kilos: reps, or seconds when `timed`.
  let trend = $state<{ v: number; r: number; timed: boolean; d: string; key: string; iso: string }[]>([]);
  /** The server answered and there is nothing to show; not while loading or without signal. */
  let never = $state(false);
  $effect(() => {
    const id = exerciseId;
    const take = (points: { weight: number; reps?: number; seconds?: number; date: string }[]) =>
      // Sets noted in reps before times existed cannot be compared with a time.
      (trend = (points.some((p) => p.seconds) ? points.filter((p) => p.seconds) : points).slice(-8).map((p) => ({ v: toDisplay(p.weight, unit), r: p.seconds ?? p.reps ?? 0, timed: !!p.seconds, iso: p.date, key: p.date.slice(0, 10), d: new Date(`${p.date.slice(0, 10)}T12:00:00`).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' }).replace('.', '') })));
    cachedGet(`/progress/exercises/${id}/history?range=all`, exerciseHistoryResponseSchema, { onCached: (c) => take(c.data) })
      .then((r) => (take(r.data), (never = r.data.length === 0)))
      .catch(() => {});
  });

  const ago = (iso: string) => {
    const days = daysSince(iso);
    return days === 0 ? t('common.today') : days === 1 ? t('common.yesterday') : tn('workout.daysAgo', days);
  };

  const lastSets = $derived(last?.sets?.length ? last.sets.map((x) => ({ w: toDisplay(x.weight, unit), r: x.seconds ?? x.reps, timed: x.seconds !== undefined, far: x.distanceM })) : []);
  const lastBest = $derived(lastSets.length ? lastSets.reduce((p, c) => (c.w > p.w || (c.w === p.w && c.r > p.r) ? c : p)) : null);
  // Without the last session's sets, the newest history point leads (its heaviest set only).
  const head = $derived(lastBest ? null : (trend.at(-1) ?? null));
  const older = $derived(trend.filter((p) => p.key !== (last ? dayOf(last.date) : head?.key)).slice(-3).reverse());
  const top = $derived(Math.max(lastBest?.w ?? 0, head?.v ?? 0, ...older.map((p) => p.v)));
  const topReps = $derived(Math.max(1, lastBest?.r ?? 0, head?.r ?? 0, ...older.map((p) => p.r)));
  /** Without weight on any of them the reps are the mark, as in the records. */
  const share = (weight: number, reps: number) => `${(top > 0 ? weight / top : reps / topReps) * 100}%`;
  /** A day's mark: its heaviest set, or its longest one when it had no weight. */
  const mark = (p: { v: number; r: number; timed: boolean }) => (p.v > 0 || !p.r ? `${weightText(p.v)} ${unit}` : count(p));
  const count = (p: { r: number; timed: boolean }) => (p.timed ? clock(p.r) : repsLabel(p.r));
</script>

{#if lastBest || head}
  <a class="last" href={`/progress/${encodeURIComponent(exerciseId)}`} aria-label={`${t('workout.lastSession')} · ${t('progress.byExercise')}`}>
    <header>
      <strong>{t('workout.recentSessions')}</strong>
      <span>{t('workout.seeProgress')} <Icon name="right" size={16} /></span>
    </header>
    <div class="sess">
      {#if lastBest}
        <div class="se cur">
          <div class="se-h"><small>{ago(last?.date ?? '')}</small><span class="se-bar"><i style:width={share(lastBest.w, lastBest.r)}></i></span><b>{setText(lastBest.w, unit, lastBest.r, lastBest.timed ? lastBest.r : null, lastBest.far)}</b></div>
          {#if lastSets.length > 1}<div class="se-sets">
            {#each lastSets as x, i (i)}<span class="se-c" class:best={x === lastBest}>{x.w > 0 ? `${weightText(x.w)} × ${x.timed ? clock(x.r) : x.r}` : x.timed ? timeText(x.r, unit, x.far) : count(x)}</span>{/each}
          </div>{/if}
        </div>
      {:else if head}
        <div class="se cur">
          <div class="se-h"><small>{ago(head.iso)}</small><span class="se-bar"><i style:width={share(head.v, head.r)}></i></span><b>{mark(head)}</b></div>
        </div>
      {/if}
      {#each older as p (p.key)}
        <div class="se">
          <div class="se-h"><small>{p.d}</small><span class="se-bar"><i style:width={share(p.v, p.r)}></i></span><b>{mark(p)}</b></div>
        </div>
      {/each}
    </div>
  </a>
{:else if never && emptyNote}
  <p class="muted never">{t('exercise.never')}</p>
{/if}

<style>
  .never {
    margin: 1rem 0 0;
    text-align: center;
    text-wrap: balance;
  }
  /* Date, bar and figure are columns of the whole list: bars of the same length mean the same weight. */
  .sess {
    display: grid;
    grid-template-columns: auto minmax(1rem, 1fr) auto;
    column-gap: 0.6rem;
  }
  .se,
  .se-h {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: 4.5rem minmax(1rem, 1fr) auto;
    grid-template-columns: subgrid;
  }
  .se {
    row-gap: 0.5rem;
    padding: 0.6rem 0;
    border-top: 1px solid var(--line);
  }
  .se:first-child {
    border-top: 0;
    padding-top: 0.25rem;
  }
  .se-h {
    align-items: center;
    row-gap: 0.25rem;
    font-size: var(--t-sm);
  }
  .se-h small {
    min-width: 4.5rem;
    color: var(--muted);
    font-size: var(--t-xs);
  }
  .se-bar {
    height: 6px;
    border-radius: 3px;
    background: var(--surface-hi);
    overflow: hidden;
  }
  .se-bar i {
    display: block;
    height: 100%;
    border-radius: 3px;
    background: var(--done-edge);
  }
  .se.cur .se-bar i {
    background: var(--accent);
  }
  .se-h b {
    text-align: end;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .se-sets {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    padding-left: min(5.1rem, 32vw);
  }
  .se-c {
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
    background: var(--surface-hi);
    color: var(--muted);
    font-size: var(--t-xs);
    font-variant-numeric: tabular-nums;
  }
  .se-c.best {
    color: var(--text);
    box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--ember) 45%, transparent);
  }
  /* Large text leaves no room for three columns: the figure goes under the bar, in every row alike. */
  @container (max-width: 14em) {
    .sess {
      grid-template-columns: auto minmax(1rem, 1fr);
    }
    .se-h b {
      grid-column: 1 / -1;
    }
  }
  .last {
    container-type: inline-size;
    display: block;
    color: inherit;
    text-decoration: none;
    margin: 1.25rem 0 7rem;
    padding: 0.875rem;
    border-radius: var(--radius-card);
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .last header {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.75rem;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 0.5rem;
  }
  .last header span {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    color: var(--muted);
    font-size: var(--t-xs);
  }
</style>
