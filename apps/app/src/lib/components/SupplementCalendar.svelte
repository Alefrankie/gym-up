<script lang="ts">
  import { t, dateLocale } from '#lib/i18n';
  import type { SupplementDto } from '@gym-up/contracts';
  import Icon from './Icon.svelte';

  /**
   * A month of supplements as a heat map: a day's tone deepens with the share of supplements taken,
   * so a missed day stands out at a glance. Months go back as far as the history the API sends (about two).
   */
  let {
    items,
    today,
    selected = null,
    onpick,
  }: { items: SupplementDto[]; today: string; selected?: string | null; onpick?: (day: string) => void } = $props();

  let offset = $state(0); // 0 = this month, -1 = last month
  const month = $derived.by(() => {
    const base = new Date(`${today}T12:00:00`);
    return new Date(base.getFullYear(), base.getMonth() + offset, 1);
  });
  const title = $derived(month.toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase()));

  const cells = $derived.by(() => {
    const p = (n: number) => String(n).padStart(2, '0');
    const y = month.getFullYear();
    const m = month.getMonth();
    const lead = (new Date(y, m, 1).getDay() + 6) % 7; // Monday first
    const count = new Date(y, m + 1, 0).getDate();
    const out: ({ key: string; num: number; taken: number[]; future: boolean } | null)[] = Array.from({ length: lead }, () => null);
    for (let d = 1; d <= count; d++) {
      const key = `${y}-${p(m + 1)}-${p(d)}`;
      out.push({ key, num: d, taken: items.flatMap((s, i) => (s.days.includes(key) ? [i] : [])), future: key > today });
    }
    return out;
  });

  /** Heat level 0–3 from the share of supplements taken that day; 3 only when every one is in. */
  const level = (taken: number) => {
    if (!items.length || taken === 0) return 0;
    if (taken >= items.length) return 3;
    return taken / items.length < 0.5 ? 1 : 2;
  };

  /** The habit starts with its first dose: the days before it were never due. */
  const firstDay = $derived(items.flatMap((s) => s.days).reduce((first, day) => (day < first ? day : first), today));

  /** Doses taken against doses due, counting only days that have already started. */
  const doses = $derived.by(() => {
    const due = cells.filter((c) => c && !c.future && c.key >= firstDay);
    return { n: due.reduce((sum, c) => sum + c!.taken.length, 0), total: due.length * items.length };
  });
</script>

<section class="cal">
  <header>
    <button type="button" class="icon ghost" aria-label={t('supplements.prevMonth')} disabled={offset <= -1} onclick={() => offset--}><Icon name="left" size={18} /></button>
    <strong>{title}</strong>
    <button type="button" class="icon ghost" aria-label={t('supplements.nextMonth')} disabled={offset >= 0} onclick={() => offset++}><Icon name="right" size={18} /></button>
  </header>
  <div class="grid" role="group" aria-label={t('supplements.monthLabel', { month: title })}>
    {#each t('supplements.weekdays').split(',') as l, i (i)}<span class="wd" aria-hidden="true">{l}</span>{/each}
    {#each cells as c, i (c?.key ?? `pad-${i}`)}
      {#if c}
        <button
          type="button"
          class="day"
          class:today={c.key === today}
          class:future={c.future}
          class:picked={c.key === selected}
          data-level={level(c.taken.length)}
          disabled={c.future || !onpick}
          aria-pressed={c.key === selected}
          aria-label={`${t('supplements.pickDay', { day: c.num })}, ${t('supplements.monthTotal', { n: c.taken.length, total: items.length })}`}
          onclick={() => onpick?.(c.key)}
        >{c.num}</button>
      {:else}
        <span></span>
      {/if}
    {/each}
  </div>
  <footer>
    <span class="scale" aria-hidden="true">0<i></i><i data-level="1"></i><i data-level="2"></i><i data-level="3"></i>{t('supplements.heatAll')}</span>
    {#if doses.total}<span class="total">{t('supplements.monthTotal', { n: doses.n, total: doses.total })}</span>{/if}
  </footer>
  <p class="hint">{t('supplements.calendarHint')}</p>
</section>

<style>
  .cal {
    padding: 1rem;
    border-radius: var(--radius-card);
    background: var(--surface);
    box-shadow: var(--shadow-card);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;
  }
  header strong {
    font-weight: 600;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 4px;
  }
  .wd {
    text-align: center;
    color: var(--faint);
    font-size: var(--t-xs);
    font-weight: 600;
    padding-bottom: 0.25rem;
  }
  .day {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    min-height: 0;
    padding: 0;
    border: 0;
    border-radius: var(--radius);
    background: var(--surface-hi);
    color: var(--faint);
    font-size: var(--t-sm);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .day:disabled {
    cursor: default;
    opacity: 1;
  }
  .day:not(.future) {
    color: var(--muted);
  }
  .day[data-level='1'],
  .scale [data-level='1'] {
    background: color-mix(in oklab, var(--accent) 28%, var(--surface));
    color: var(--text);
  }
  .day[data-level='2'],
  .scale [data-level='2'] {
    background: color-mix(in oklab, var(--accent) 58%, var(--surface));
    color: var(--text);
  }
  .day[data-level='3'],
  .scale [data-level='3'] {
    background: var(--accent);
    color: var(--accent-ink);
  }
  .day.today {
    box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--text);
  }
  .day.picked {
    box-shadow: 0 0 0 2px var(--text) inset;
  }
  .day.today.picked {
    box-shadow: 0 0 0 2px var(--text) inset, 0 0 0 2px var(--surface), 0 0 0 4px var(--text);
  }
  .day.future {
    background: none;
    box-shadow: 0 0 0 1px var(--line) inset;
  }
  footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin-top: 1rem;
    font-size: var(--t-xs);
    color: var(--muted);
  }
  .scale {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .scale i {
    width: 12px;
    height: 12px;
    border-radius: 3px;
    background: var(--surface-hi);
  }
  .scale i:first-of-type {
    margin-left: 2px;
  }
  .scale i:last-of-type {
    margin-right: 2px;
  }
  .total {
    font-variant-numeric: tabular-nums;
  }
  .hint {
    margin: 0.5rem 0 0;
    font-size: var(--t-xs);
    color: var(--faint);
  }
</style>
