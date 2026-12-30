<script lang="ts">
  import { attemptIds } from '#lib/attempt-ids';
  import LoadError from '#lib/components/LoadError.svelte';
  import AppNav from '#lib/components/AppNav.svelte';
  import BackLink from '#lib/components/BackLink.svelte';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { t, tn } from '#lib/i18n';
  import { onMount } from 'svelte';
  import type { SupplementListResponse } from '@gym-up/contracts';
  import { api, ApiRequestError, NetworkError } from '#lib/api/client';
  import { invalidateCache } from '#lib/offline/cache';
  import { session } from '#lib/session';
  import { dayTitle, longDate } from '#lib/dates';
  import { CREATINE_REMINDER_KEY, REMINDER_SIGNATURE_KEY, creatineReminderError, loadSupplements, localDay, persistMark, supplementLabel, withMark } from '#lib/supplements';
  import { cancelCreatineReminder, scheduleCreatineReminder } from '#lib/notify';
  import DayStrip from '#lib/components/DayStrip.svelte';
  import SupplementCalendar from '#lib/components/SupplementCalendar.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import AddSupplementSheet from '#lib/components/AddSupplementSheet.svelte';
  import Sheet from '#lib/components/Sheet.svelte';

  const today = localDay();
  let list = $state<SupplementListResponse | null>(null);
  let error = $state<string | null>(null);
  let adding = $state(false);
  let removing = $state<{ id: string; name: string } | null>(null);
  let removeBusy = $state(false);
  let creatineReminderEnabled = $state(false);
  let reminderBusy = $state(false);

  const creatine = (response: SupplementListResponse | null) =>
    response?.items.find((item) => /creatina|creatine/i.test(item.name)) ?? null;

  async function load() {
    try {
      list = (await loadSupplements(today, (r) => {
        list = r;
      })).data;
      creatineReminderEnabled = localStorage.getItem(CREATINE_REMINDER_KEY) === 'on';
    } catch (e) {
      error = e instanceof NetworkError ? t('supplements.offlineEmpty') : t('supplements.loadError');
    }
  }

  onMount(async () => {
    creatineReminderEnabled = localStorage.getItem(CREATINE_REMINDER_KEY) === 'on';
    if (await session.require()) await load();
  });

  async function toggleCreatineReminder() {
    if (reminderBusy) return;
    reminderBusy = true;
    try {
    error = null;
    if (creatineReminderEnabled) {
      if (!(await cancelCreatineReminder())) {
        error = t('supplements.reminderError');
        return;
      }
      localStorage.removeItem(CREATINE_REMINDER_KEY);
      localStorage.removeItem(REMINDER_SIGNATURE_KEY);
      creatineReminderEnabled = false;
      creatineReminderError.set(false);
      return;
    }
    const item = creatine(list);
    if (!item) return;
    if (!(await scheduleCreatineReminder(item.days.includes(localDay())))) {
      error = t('supplements.reminderError');
      return;
    }
    localStorage.setItem(CREATINE_REMINDER_KEY, 'on');
    localStorage.setItem(REMINDER_SIGNATURE_KEY, `${localDay()}:${item.days.includes(localDay())}`);
    creatineReminderError.set(false);
    creatineReminderEnabled = true;
    } finally {
      reminderBusy = false;
    }
  }

  async function toggle(id: string, taken: boolean, day = today) {
    if (!list) return;
    // A plain copy: IndexedDB cannot store Svelte's reactive proxies.
    const next = withMark($state.snapshot(list), id, taken, day);
    list = next;
    void persistMark(next, id, taken, day);
  }

  /** A day picked on the calendar, to fill in what was taken on days already gone. */
  let picked = $state<string | null>(null);

  const ids = attemptIds();

  /** Saves from the add sheet; returns an error message for the sheet to show, or null once added. */
  async function add(value: string): Promise<string | null> {
    try {
      await api('/supplements', { body: { id: ids.for(value.trim()), name: value } });
      ids.done(value.trim());
      await invalidateCache(['/supplements']);
      await load();
      adding = false;
      return null;
    } catch (e) {
      return e instanceof ApiRequestError ? e.message : t('supplements.addNeedsConnection');
    }
  }

  async function remove(id: string) {
    if (removeBusy) return;
    removeBusy = true;
    error = null;
    try {
      await api(`/supplements/${id}`, { method: 'DELETE' });
      await invalidateCache(['/supplements']);
      await load();
      removing = null;
      if (!creatine(list) && creatineReminderEnabled) await toggleCreatineReminder();
    } catch (e) {
      error = e instanceof ApiRequestError ? e.message : t('supplements.removeNeedsConnection');
      removing = null;
    } finally {
      removeBusy = false;
    }
  }
</script>

<main>
  <BackLink href="/more" label={t('common.back')} anywhere />
  <header class="head">
    <div>
      <h1>{t('supplements.title')}</h1>
      <p class="muted lead">{t('supplements.lead', { date: longDate() })}</p>
    </div>
    {#if list?.items.length}
      {@const done = list.items.filter((s) => s.taken).length}
      <p class="tally">
        <span class="sr-only">{t('supplements.tallyLabel', { n: done, total: list.items.length })}</span>
        <strong aria-hidden="true">{done}/{list.items.length}</strong>
        <span aria-hidden="true">{t('supplements.tally')}</span>
      </p>
    {/if}
  </header>
  {#if error || $creatineReminderError}<LoadError message={error ?? t('supplements.reminderError')} retry={!!error && !list} />{/if}

  {#if list}
    <ul class="items">
      {#each list.items as s (s.id)}
        <li class="row" class:on={s.taken}>
          <button type="button" class="mark" aria-pressed={s.taken} onclick={() => toggle(s.id, !s.taken)}>
            <span class="tick" aria-hidden="true">{#if s.taken}<Icon name="check" size={20} />{/if}</span>
            <span class="grow">
              <strong>{supplementLabel(s.name)}</strong>
              <span class="meta">
                {#if s.streak > 1}<span class="streak">{t('supplements.streak', { n: s.streak })}</span>{:else}{tn('supplements.daysThisMonth', s.days.filter((d) => d.startsWith(list!.day.slice(0, 7))).length)}{/if}
              </span>
              <DayStrip days={s.days} today={list.day} label={supplementLabel(s.name)} />
            </span>
            <span class="state">{s.taken ? t('supplements.rowTaken') : t('supplements.rowMark')}</span>
          </button>
          <button type="button" class="ghost del" aria-label={t('supplements.removeLabel', { name: supplementLabel(s.name) })} onclick={() => (removing = { id: s.id, name: supplementLabel(s.name) })}><Icon name="trash" size={18} /></button>
        </li>
      {/each}
    </ul>
    <button type="button" class="add" onclick={() => (adding = true)}><Icon name="plus" size={18} /> {t('supplements.addButton')}</button>

    {#if creatine(list)}
      {@const paused = creatineReminderEnabled && creatine(list)!.taken}
      <button type="button" class="reminder" role="switch" aria-checked={creatineReminderEnabled} aria-labelledby="reminder-label" aria-describedby="reminder-detail" aria-busy={reminderBusy} disabled={reminderBusy} onclick={toggleCreatineReminder}>
        <span class="reminder-copy">
          <strong id="reminder-label">{t('supplements.reminderChannel')}</strong>
          <span id="reminder-detail" aria-live="polite">{paused ? t('supplements.reminderPaused') : t('supplements.reminderSchedule')}</span>
          <span class="reminder-status" class:warn={$creatineReminderError && !reminderBusy} aria-live="polite">{reminderBusy ? '' : $creatineReminderError ? t('supplements.reminderNeedsAttention') : ''}</span>
        </span>
        <span class="reminder-track" class:on={creatineReminderEnabled} aria-hidden="true"><span class="reminder-thumb"></span></span>
      </button>
    {/if}

    <SupplementCalendar items={list.items} today={list.day} selected={picked} onpick={(d) => (picked = picked === d ? null : d)} />
    {#if picked}
      {@const day = picked}
      <section class="pick" aria-label={dayTitle(day, list.day)}>
        <strong class="when">{dayTitle(day, list.day)}</strong>
        {#each list.items as s (s.id)}
          {@const on = s.days.includes(day)}
          <button type="button" class="pick-row" aria-pressed={on} onclick={() => toggle(s.id, !on, day)}>
            <span class="tick small" class:on>{#if on}<Icon name="check" size={14} />{/if}</span>
            {supplementLabel(s.name)}
          </button>
        {/each}
      </section>
    {/if}
  {:else if !error}
    <Skeleton rows={5} tile={40} height={56} />
  {/if}
</main>
<AppNav />

{#if adding && list}
  <AddSupplementSheet existing={list.items.map((s) => s.name)} onadd={add} onclose={() => (adding = false)} />
{/if}

{#if removing}
  {@const target = removing}
  <Sheet title={t('supplements.removeTitle')} onclose={() => !removeBusy && (removing = null)}>
    <p class="muted sheet-sub">{t('supplements.confirmRemove', { name: target.name })}</p>
    <div class="sheet-actions">
      <button type="button" class="danger" disabled={removeBusy} aria-busy={removeBusy} aria-label={removeBusy ? t('supplements.removing', { name: target.name }) : undefined} onclick={() => remove(target.id)}>
        <span class="busy-label"><Icon name="trash" size={18} /> {t('supplements.removeLabel', { name: target.name })}</span>{#if removeBusy}<span class="busy-spin" aria-hidden="true"></span>{/if}
      </button>
      <button type="button" class="ghost" data-sheet-initial-focus disabled={removeBusy} onclick={() => (removing = null)}>{t('common.cancel')}</button>
    </div>
  </Sheet>
{/if}

<style>
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 0 1rem;
  }
  .head > :first-child {
    flex: 1 1 9rem;
  }
  .lead {
    margin-top: -0.5rem;
    font-size: var(--t-sm);
  }
  .tally {
    margin: 0 0 1rem;
    display: grid;
    justify-items: end;
    flex: none;
  }
  .tally strong {
    font-size: var(--t-num);
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  .tally span {
    color: var(--muted);
    font-size: var(--t-xs);
  }
  .reminder {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    width: 100%;
    padding: 0.875rem 1rem;
    margin: 0 0 1.5rem;
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: 0 0 0 1px var(--line) inset;
    color: var(--text);
    text-align: left;
    font-weight: 400;
  }
  .reminder:active:not(:disabled) { transform: none; }
  .reminder:disabled { opacity: 1; cursor: progress; }
  .reminder:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .reminder-copy { display: grid; gap: 0.125rem; min-width: 0; }
  .reminder-copy strong { font-size: var(--t-base); font-weight: 600; }
  .reminder-copy > span { color: var(--muted); font-size: var(--t-sm); line-height: 1.4; }
  .reminder-copy .reminder-status:empty { display: none; }
  .reminder-copy .reminder-status { font-size: var(--t-xs); }
  .reminder-copy .reminder-status.warn { color: var(--danger); }
  .reminder-track {
    position: relative;
    flex: 0 0 auto;
    width: 44px;
    height: 26px;
    border-radius: 999px;
    background: var(--line-strong);
    transition: background-color 200ms var(--ease);
  }
  .reminder-thumb {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--text);
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.3);
  }
  .reminder-track.on { background: var(--accent); }
  .reminder-track.on .reminder-thumb { background: var(--accent-ink); transform: translateX(18px); }
  .reminder:disabled .reminder-track { opacity: 0.6; }
  @media (prefers-reduced-motion: no-preference) {
    .reminder-thumb { transition: transform 180ms var(--ease), background-color 180ms var(--ease); }
  }
  .items {
    list-style: none;
    margin: 1.25rem 0 0.75rem;
    padding: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.625rem;
  }
  .row {
    display: flex;
    align-items: center;
    border-radius: var(--radius-md);
    background: var(--surface);
    box-shadow: 0 0 0 1px var(--line) inset;
  }
  .row.on {
    background: var(--done);
    box-shadow: 0 0 0 1px var(--done-edge) inset;
  }
  .mark {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.375rem 0.75rem;
    min-height: 76px;
    padding: 0.75rem 0.25rem 0.75rem 0.875rem;
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    box-shadow: none;
    color: inherit;
    text-align: left;
    font-weight: 400;
  }
  @media (prefers-reduced-motion: no-preference) {
    .row,
    .tick,
    .state {
      transition: background-color 180ms var(--ease), box-shadow 180ms var(--ease), color 180ms var(--ease); /* dis-lint-ignore: app.css defines no motion duration tokens; matches the reminder switch */
    }
  }
  .mark:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .tick {
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    box-shadow: 0 0 0 2px var(--line-strong) inset;
    color: var(--accent-ink);
  }
  .on .tick,
  .tick.on {
    background: var(--accent);
    box-shadow: none;
  }
  .grow {
    flex: 1 1 6rem;
    min-width: 0;
    display: grid;
    gap: 0.375rem;
  }
  .grow strong {
    font-size: var(--t-md);
    font-weight: 600;
  }
  .meta {
    color: var(--muted);
    font-size: var(--t-sm);
  }
  .streak {
    color: var(--ember);
  }
  .state {
    flex: none;
    margin-left: auto;
    font-size: var(--t-sm);
    color: var(--muted);
  }
  .on .state {
    color: var(--accent-hi);
    font-weight: 600;
  }
  .del {
    flex: none;
    width: 48px;
    min-height: 48px;
    padding: 0;
    color: var(--faint);
  }
  .add {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    width: 100%;
    min-height: 48px;
    margin: 0 0 1.25rem;
    border-radius: var(--radius);
    background: none;
    box-shadow: 0 0 0 1px var(--line-strong) inset;
    color: var(--accent-hi);
  }
  .pick {
    display: grid;
    gap: 0.25rem;
    margin-top: 0.75rem;
    padding: 0.75rem 1rem;
    border-radius: var(--radius-md);
    background: var(--surface);
  }
  .pick-row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 48px;
    padding: 0;
    background: none;
    border: 0;
    color: inherit;
    text-align: left;
  }
  .tick.small {
    width: 28px;
    height: 28px;
    min-height: 28px;
  }
  .sheet-sub {
    margin: -0.25rem 0 1.25rem;
    font-size: var(--t-sm);
  }
  .sheet-actions {
    display: grid;
    gap: 0.5rem;
  }
  .sheet-actions button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    min-height: 48px;
    border-radius: 999px;
  }
  .when {
    color: var(--muted);
    font-size: var(--t-sm);
    text-transform: capitalize;
  }
</style>
