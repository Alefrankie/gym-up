<script lang="ts">
  import { dayLabel } from '#lib/plan-names';
  import type { WorkoutHistoryItemDto } from '@gym-up/contracts';
  import { dateLocale, t, tn } from '#lib/i18n';
  import { localDay } from '#lib/dates';
  import { sessionTotal } from '#lib/set-text';
  import Sheet from './Sheet.svelte';

  /** The week behind Home's "This week" tile: each day with what was trained, or a way to log or train it. */
  let {
    days,
    trained,
    items,
    target,
    onpick,
    onclose,
  }: {
    days: string[];
    trained: Set<string>;
    items: WorkoutHistoryItemDto[];
    target: number;
    onpick: (day: string) => void;
    onclose: () => void;
  } = $props();

  const todayKey = localDay();
  const label = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(dateLocale(), { weekday: 'short', day: 'numeric' }).replace('.', '');
  const byDay = $derived.by(() => {
    const map = new Map<string, WorkoutHistoryItemDto>();
    for (const w of items) {
      const d = localDay(new Date(w.workoutDate));
      if (!map.has(d)) map.set(d, w);
    }
    return map;
  });
  const done = $derived(days.filter((d) => trained.has(d)).length);
</script>

<Sheet title={t('week.title')} {onclose}>
  <p class="total"><span class="big">{done}<small>/{target}</small></span></p>
  <ul class="days">
    {#each days as d (d)}
      {@const w = byDay.get(d)}
      {@const future = d > todayKey}
      <li class:done={!!w} class:now={d === todayKey}>
        <span class="dd">{label(d)}</span>
        {#if w}
          {@const total = w.status === 'completed' ? sessionTotal(w) : null}
          <a class="what" href={`/workout/${w.id}`}>
            <strong>{dayLabel(w.routineDayName)}</strong>
            <span class="muted">{tn('week.exercises', w.exerciseCount)}</span>
          </a>
          {#if total}<span class="kg">{total.value} {total.unit}</span>{/if}
        {:else if future}
          <span class="what muted">{t('week.upcoming')}</span>
        {:else}
          <span class="what muted">{d === todayKey ? t('week.today') : t('week.noWorkout')}</span>
          <button type="button" class:primary-mini={d === todayKey} class="mini" onclick={() => onpick(d)}>{d === todayKey ? t('week.train') : t('week.log')}</button>
        {/if}
      </li>
    {/each}
  </ul>
  <a class="see" href="/progress">{t('week.seeProgress')}</a>
</Sheet>

<style>
  .total {
    margin: -0.25rem 0 0.5rem;
  }
  .big {
    font-size: 2.25rem;
    font-weight: 600;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }
  .big small {
    color: var(--muted);
    font-size: 1.1rem;
  }
  .days {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 3.5rem 1fr auto;
    align-items: center;
    gap: 0.6rem;
    min-height: 56px;
    border-bottom: 1px solid var(--line);
  }
  .dd {
    color: var(--muted);
    font-size: var(--t-sm);
    font-weight: 600;
    text-transform: capitalize;
  }
  li.done .dd {
    color: var(--done-ink);
  }
  li.now .dd {
    color: var(--accent-hi);
  }
  .what {
    display: grid;
    min-width: 0;
    color: var(--text);
    text-decoration: none;
  }
  .what strong {
    font-weight: 550;
  }
  .what span {
    font-size: var(--t-sm);
  }
  .kg {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .mini {
    min-height: 40px;
    padding: 0 0.85rem;
    border-radius: 999px;
    font-size: var(--t-sm);
  }
  .primary-mini {
    background: var(--accent);
    color: var(--accent-ink);
    box-shadow: none;
  }
  .see {
    display: grid;
    place-items: center;
    min-height: 48px;
    color: var(--accent-hi);
    font-weight: 600;
    text-decoration: none;
  }
</style>
