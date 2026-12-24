<script lang="ts">
  import { onMount } from 'svelte';
  import type { SupplementListResponse } from '@gym-up/contracts';
  import { NetworkError } from '#lib/api/errors';
  import { shortDay } from '#lib/dates';
  import { localDay } from '#lib/dates';
  import { creatineReminderError, initial, loadSupplements, persistMark, supplementLabel, withMark } from '#lib/supplements';
  import { t, tn } from '#lib/i18n';
  import Icon from './Icon.svelte';

  /** Today's supplement checklist: one tap to say "taken", so there is no more wondering about the creatine. */
  let list = $state<SupplementListResponse | null>(null);
  let offline = $state(false);

  onMount(async () => {
    try {
      list = (await loadSupplements(localDay(), (r) => (list = r))).data;
    } catch (e) {
      offline = e instanceof NetworkError;
    }
  });

  /** The 7 days ending today, oldest first, with their weekday letter. */
  function last7(today: string) {
    // Weekday letters come Monday-first; getDay() counts from Sunday.
    const L = t('week.letters');
    const base = new Date(`${today}T12:00:00`);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() - (6 - i));
      return { key: localDay(d), letter: L[(d.getDay() + 6) % 7]! };
    });
  }

  const done = $derived(list ? list.items.filter((i) => i.taken).length : 0);

  async function toggle(id: string, taken: boolean) {
    if (!list) return;
    navigator.vibrate?.(10);
    // Paint first: the tick must feel instant, saving happens behind it.
    // A plain copy: IndexedDB cannot store Svelte's reactive proxies.
    const next = withMark($state.snapshot(list), id, taken);
    list = next;
    void persistMark(next, id, taken);
  }
</script>

{#if list && list.items.length}
  <section class="supps" aria-label={t('supps.todayLabel')}>
    <!-- Same header pattern as "Recent workouts · See all": the title and the way into the history. -->
    <header>
      <div class="title">
        <h2>{t('supps.title')}</h2>
        <span class="muted count" class:hidden={list.items.length <= 2}>{t('supps.summary', { day: shortDay(list.day), done, total: list.items.length })}</span>
      </div>
      <a class="manage" href="/supplements">{t('supps.history')} <Icon name="right" size={16} /></a>
    </header>
    {#if $creatineReminderError}<p class="error" role="alert">{t('supplements.reminderError')}</p>{/if}
    {#if list.items.length <= 2}
      <!-- With one or two supplements a chip looks lost: each gets a full row with its last 7 days. -->
      <div class="rows">
        {#each list.items as s (s.id)}
          <button type="button" class="tile" class:on={s.taken} aria-pressed={s.taken} onclick={() => toggle(s.id, !s.taken)}>
            <span class="big" aria-hidden="true">{#if s.taken}<Icon name="check" size={22} />{:else}{initial(supplementLabel(s.name))}{/if}</span>
            <span class="info">
              <strong>{supplementLabel(s.name)}</strong>
              <span class="muted">{s.taken ? t('supps.doneToday') : t('supps.tapToMark')}</span>
            </span>
            {#if s.streak > 1}
              <!-- DR-0037 design: the streak is the tile's number, in amber. -->
              <span class="streak-big"><span class="sr-only">{tn('supps.streak', s.streak)}</span><b aria-hidden="true">{s.streak}</b><small aria-hidden="true">{t('supps.streakDays')}</small></span>
            {/if}
          </button>
        {/each}
      </div>
    {:else}
    <div class="chips">
      {#each list.items as s (s.id)}
        <button type="button" class="pill" class:on={s.taken} aria-pressed={s.taken} onclick={() => toggle(s.id, !s.taken)}>
          <span class="box" aria-hidden="true">{#if s.taken}<Icon name="check" size={14} />{/if}</span>
          <span class="name">{supplementLabel(s.name)}</span>
          {#if s.streak > 1}<span class="streak"><Icon name="flame" size={12} />{s.streak}</span>{/if}
        </button>
      {/each}
    </div>
    {/if}
  </section>
{:else if offline}
  <!-- Nothing saved yet and no signal: the checklist appears the first time there is a connection. -->
{/if}

<style>
  .hidden {
    display: none;
  }
  .streak-big {
    display: grid;
    justify-items: end;
    margin-left: auto;
    line-height: 1;
  }
  .streak-big b {
    color: var(--ember);
    font-size: 2rem;
    font-weight: 600;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
  }
  .streak-big small {
    margin-top: 0.2rem;
    color: var(--muted);
    font-size: var(--t-xs);
  }
  .supps {
    margin: 0 0 1.25rem;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.6rem;
  }
  h2 {
    margin: 0;
  }
  .count {
    font-size: var(--t-sm);
  }
  .title {
    display: grid;
    gap: 0.1rem;
  }
  .manage {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
    min-height: 40px;
    font-size: var(--t-sm);
    font-weight: 600;
    text-decoration: none;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 44px;
    padding: 0 0.9rem 0 0.6rem;
    border-radius: 999px;
    background: var(--surface);
    box-shadow: 0 0 0 1px var(--line) inset;
    color: var(--text);
    font-weight: 500;
    transition:
      background-color 200ms var(--ease),
      box-shadow 200ms var(--ease);
  }
  .box {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    box-shadow: 0 0 0 1.5px var(--line-strong) inset;
    color: var(--accent-ink);
    transition: background-color 200ms var(--ease);
  }
  .pill.on {
    background: var(--accent-soft);
    box-shadow: 0 0 0 1px rgb(var(--accent-rgb) / 0.45) inset;
  }
  .pill.on .box {
    background: var(--done);
    box-shadow: inset 0 0 0 1.5px var(--done-edge);
    color: var(--done-ink);
  }
  .streak {
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    color: var(--ember);
    font-size: var(--t-xs);
    font-weight: 600;
  }
  .rows {
    display: grid;
    gap: 0.5rem;
  }
  .tile {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    min-height: 72px;
    padding: 0.75rem 1rem 0.75rem 0.75rem;
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: 0 0 0 1px var(--line) inset;
    text-align: left;
    color: var(--text);
    transition:
      background-color 200ms var(--ease),
      box-shadow 200ms var(--ease);
  }
  .tile.on {
    background: var(--done);
    box-shadow: 0 0 0 1px var(--done-edge) inset;
  }
  /* Untaken: the supplement's initial, so the circle is never an empty hole. */
  .big {
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: var(--accent-soft);
    color: var(--accent-hi);
    font-size: var(--t-md);
    font-weight: 650;
    transition: background-color 200ms var(--ease);
  }
  .tile.on .big {
    background: var(--done);
    box-shadow: inset 0 0 0 1.5px var(--done-edge);
    color: var(--done-ink);
  }
  .info {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 0.1rem;
  }
  .info strong {
    font-weight: 600;
  }
  .info .muted {
    font-size: var(--t-sm);
    font-weight: 400;
  }
</style>
