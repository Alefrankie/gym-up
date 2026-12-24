<script lang="ts">
  import { t } from '#lib/i18n';
  /** The last seven days ending on `today` (YYYY-MM-DD), one short bar each: filled when taken, today outlined. */
  let { days, today, label }: { days: string[]; today: string; label: string } = $props();

  const SPAN = 7;
  const cells = $derived.by(() => {
    const on = new Set(days);
    const end = new Date(`${today}T00:00:00Z`);
    return Array.from({ length: SPAN }, (_, i) => {
      const d = new Date(end);
      d.setUTCDate(end.getUTCDate() - (SPAN - 1 - i));
      const key = d.toISOString().slice(0, 10);
      return { key, on: on.has(key), today: key === today };
    });
  });
  const total = $derived(cells.filter((c) => c.on).length);
</script>

<span class="strip" role="img" aria-label={t('supplements.stripLabel', { label, total, count: SPAN })}>
  {#each cells as c (c.key)}<span class:on={c.on} class:today={c.today}></span>{/each}
</span>

<style>
  .strip {
    display: flex;
    gap: 4px;
  }
  span span {
    flex: 0 1 14px;
    height: 6px;
    border-radius: 3px;
    background: color-mix(in oklab, var(--text) 18%, transparent); /* shows on the plain and on the "taken" row */
  }
  span span.on {
    background: var(--accent);
  }
  span span.today {
    outline: 1px solid var(--muted);
    outline-offset: 1px;
  }
</style>
