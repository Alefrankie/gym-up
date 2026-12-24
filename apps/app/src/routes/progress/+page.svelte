<script lang="ts">
  import SectionHeader from '#lib/components/SectionHeader.svelte';
  import Segmented from '#lib/components/Segmented.svelte';
  import StatTile from '#lib/components/StatTile.svelte';
  import RecordsList from '#lib/components/RecordsList.svelte';
  import SessionBars from '#lib/components/SessionBars.svelte';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { exerciseName } from '#lib/exercise-name';
  import { toDisplay, toDisplayVolume } from '#lib/weight';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { t, tn, dateLocale, type MessageKey } from '#lib/i18n';
  import Select from '#lib/components/Select.svelte';
  import { onMount } from 'svelte';
  import {
    calendarResponseSchema,
    exerciseHistoryResponseSchema,
    exerciseListResponseSchema,
    personalRecordsResponseSchema,
    streakSchema,
    type CalendarDayDto,
    type ChartPointDto,
    type DateRange,
    type ExerciseDto,
    type PersonalRecordDto,
    type StreakDto,
  } from '@gym-up/contracts';
  import { api, ApiRequestError, NetworkError } from '#lib/api/client';
  import { cachedGet } from '#lib/offline/cache';
  import { inSteps } from '#lib/in-steps.svelte';
  import { localDay } from '#lib/dates';
  import { yearGrid } from '#lib/year-grid';
  import { session } from '#lib/session';
  import AppNav from '#lib/components/AppNav.svelte';
  import ColumnChart from '#lib/components/ColumnChart.svelte';
  import LogDaySheet from '#lib/components/LogDaySheet.svelte';
  import Icon from '#lib/components/Icon.svelte';

  const RANGES: Array<{ value: DateRange; label: MessageKey }> = [
    { value: '7d', label: 'progress.range7' },
    { value: '30d', label: 'progress.range30' },
    { value: 'all', label: 'progress.rangeAll' },
  ];

  // Raw: answers are only ever replaced whole.
  let streak = $state.raw<StreakDto | null>(null);
  let calendar = $state.raw<CalendarDayDto[]>([]);
  // DR-0032: yesterday's missed training day can be frozen once per week.
  let freezing = $state(false);
  async function freezeStreak() {
    freezing = true;
    try {
      streak = await api('/progress/streak/freeze', { method: 'POST', schema: streakSchema });
    } catch (e) {
      fail(e, t('progress.freezeError'));
    } finally {
      freezing = false;
    }
  }
  const frozen = $derived(new Set(streak?.frozenDays ?? []));
  // Tapping a past day (up to 60 days back) logs a workout on it.
  let logDay = $state<string | null>(null);
  // A day already trained opens what was done (to review or fix it); an empty one offers to log a routine.
  function openDay(date: string) {
    const done = calendar.find((d) => d.date === date)?.workoutId;
    if (done) void goto(`/workout/${done}`);
    else logDay = date;
  }
  const sixtyDaysAgo = localDay(new Date(Date.now() - 60 * 86_400_000));

  const monthName = (m: number, month: 'short' | 'long') => new Date(2000, m, 1).toLocaleDateString(dateLocale(), { month });
  const DAYS = $derived(t('progress.dayLabels').split(','));
  const now = new Date();
  // The person's calendar, as the server counts it (DR-0046).
  const today = localDay(now);
  const monthKey = today.slice(0, 7);
  const yearKey = today.slice(0, 4);

  const done = $derived(new Set(calendar.filter((d) => d.hasWorkout).map((d) => d.date)));
  const thisMonth = $derived([...done].filter((d) => d.startsWith(monthKey)).length);
  const thisYear = $derived([...done].filter((d) => d.startsWith(yearKey)).length);

  const weeks = yearGrid(today);
  const thisWeek = $derived(weeks.at(-1)!.filter((d) => done.has(d.date)).length);
  /** Month name over the first week column that starts in that month. */
  const monthLabels = $derived(
    weeks.map((col, i) => {
      const month = col[0]!.date.slice(5, 7);
      return month !== weeks[i - 1]?.[0]!.date.slice(5, 7) ? monthName(Number(month) - 1, 'short').replace('.', '') : '';
    }),
  );
  const recentWeeks = weeks.slice(-12);

  // Tiles and calendar first; the cards under them come in the next frames.
  const cards = inSteps(() => (streak ? 6 : 0));

  /** No finished workout yet. */
  const fresh = $derived(streak?.total === 0);

  let heat = $state<HTMLElement>();
  // Open on the current weeks, like a calendar scrolled to today.
  $effect(() => {
    if (heat) heat.scrollLeft = heat.scrollWidth;
  });
  let exercises = $state.raw<ExerciseDto[]>([]);
  let records = $state.raw<PersonalRecordDto[]>([]);
  const requestedExercise = $derived(page.params.exercise);
  let historyReady = $state(false);
  let exerciseId = $state('');
  let range = $state<DateRange>('30d');
  let metric = $state<'weight' | 'volume'>('weight');
  let points = $state.raw<ChartPointDto[]>([]);
  let error = $state<string | null>(null);
  let stale = $state(false);

  const unit = $derived(session.user?.weightUnit ?? 'kg');
  /** Weights keep the quarter kilo; a session's volume reads better whole. */
  const convert = (kg: number) => {
    if (metric === 'volume') return toDisplayVolume(kg, unit);
    return Math.round(toDisplay(kg, unit) * 100) / 100;
  };
  const values = $derived(points.map((p) => convert(metric === 'weight' ? p.weight : p.volume)));

  function fail(e: unknown, fallback: string) {
    error =
      e instanceof NetworkError
        ? t('progress.offlineEmpty')
        : e instanceof ApiRequestError
          ? e.message
          : fallback;
  }

  async function loadHistory() {
    if (!exerciseId) {
      points = [];
      return;
    }
    const path = `/progress/exercises/${exerciseId}/history?range=${range}`;
    // A slow answer for an exercise or range no longer chosen must not replace the chosen one.
    const wanted = () => path === `/progress/exercises/${exerciseId}/history?range=${range}`;
    try {
      const res = await cachedGet(path, exerciseHistoryResponseSchema, { onCached: (c) => wanted() && (points = c.data) });
      if (!wanted()) return;
      points = res.data;
      stale ||= res.stale;
    } catch (e) {
      if (wanted()) fail(e, t('progress.historyError'));
    }
  }

  onMount(async () => {
    if (!(await session.require())) return;
    if (requestedExercise) {
      exerciseId = requestedExercise;
      range = 'all';
      try {
        const list = await cachedGet('/progress/exercises', exerciseListResponseSchema);
        exercises = list.data;
        stale = list.stale;
        await loadHistory();
      } catch (e) {
        fail(e, t('progress.loadError'));
      } finally {
        historyReady = true;
      }
      return;
    }
    // On its own: without its answer the rest of the screen is still useful.
    cachedGet('/progress/records', personalRecordsResponseSchema, { onCached: (r) => (records = r.data) })
      .then((r) => (records = r.data))
      .catch(() => {});
    try {
      const [s, c, x] = await Promise.all([
        cachedGet('/progress/streak', streakSchema, { onCached: (c) => (streak = c.data) }),
        cachedGet('/progress/calendar?days=371', calendarResponseSchema, { onCached: (c) => (calendar = c.data) }),
        cachedGet('/progress/exercises', exerciseListResponseSchema, { onCached: (c) => ((exercises = c.data), (exerciseId ||= (c.data[0]?.id ?? ''))) }),
      ]);
      streak = s.data;
      calendar = c.data;
      exercises = x.data;
      stale = s.stale || c.stale || x.stale;
      // The person may have picked another one from the saved list meanwhile.
      if (!exercises.some((x) => x.id === exerciseId)) exerciseId = exercises[0]?.id ?? '';
      await loadHistory();
    } catch (e) {
      fail(e, t('progress.loadError'));
    }
  });
</script>

<main>
  <h1>{t('nav.progress')}</h1>
  {#if stale}<p class="muted">{t('progress.stale')}</p>{/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}

  {#if streak}
    {#if fresh}
      <!-- Nothing to measure yet: one way forward instead of a wall of zeros. -->
      <section class="card first">
        <span class="first-mark"><Icon name="chart" size={24} /></span>
        <h2>{t('progress.firstTitle')}</h2>
        <p>{t('progress.firstText')}</p>
        <a class="first-go" href="/dashboard"><Icon name="bolt" size={18} /> {t('progress.firstGo')}</a>
      </section>
    {:else}
    <div class="tiles">
      <!-- Tablero tiles (DR-0037): the number is the tile; the caption says what it counts. -->
      <StatTile href="/history" label={t('progress.currentStreak')} value={streak.weeks} unit={tn('progress.unitWeeks', streak.weeks)} tone="ember" size="lg" />
      <StatTile href="/history" label={t('progress.thisWeek')} value={thisWeek} unit={streak.weekTarget ? `/${streak.weekTarget}` : tn('progress.unitWorkouts', thisWeek)} size="lg" />
      <StatTile href="/history" label={monthName(now.getMonth(), 'long').replace(/^./, (c) => c.toUpperCase())} value={thisMonth} unit={tn('progress.unitWorkouts', thisMonth)} size="lg" />
      <StatTile href="/history" label={t('progress.totalWorkouts')} value={streak.total} size="lg" />
    </div>
    {/if}

    {#if streak.canFreeze}
      <section class="card freeze">
        <p>{t('progress.freezeHint')}</p>
        <button type="button" class="primary" disabled={freezing} onclick={freezeStreak}><Icon name="snow" size={18} /> {t('progress.freeze')}</button>
      </section>
    {/if}

    <section class="card year">
      <div class="year-head">
        <SectionHeader title={tn('progress.workouts', thisYear)} />
        <span class="muted">{yearKey}</span>
      </div>
      <div class="heat-wrap">
        <div class="labels" aria-hidden="true">
          <span></span>
          {#each DAYS as d, i (i)}<span>{d}</span>{/each}
        </div>
        <div class="heat" bind:this={heat} aria-label={t('progress.yearLabel')}>
          {#each weeks as col, i (col[0]!.date)}
            <div class="col">
              <span class="m">{monthLabels[i]}</span>
              {#each col as day (day.date)}
                {#if !day.future && day.date >= sixtyDaysAgo}
                  <button type="button" class="cell" class:on={done.has(day.date)} class:frozen={frozen.has(day.date)} title={day.date} aria-label={t('logDay.title', { day: day.date })} onclick={() => openDay(day.date)}></button>
                {:else}
                  <span class="cell" class:on={done.has(day.date)} class:frozen={frozen.has(day.date)} class:future={day.future} title={day.date}></span>
                {/if}
              {/each}
            </div>
          {/each}
        </div>
      </div>
      {#if fresh}<p class="muted past-hint">{t('progress.firstPast')}</p>{/if}
    </section>

    {#if cards.shown >= 4 && !fresh}
    <section class="card">
      <SectionHeader title={t('progress.perWeek')} />
      <p class="muted chart-sub">{t('progress.last12Weeks')}</p>
      <ColumnChart
        values={recentWeeks.map((col) => col.filter((d) => done.has(d.date)).length)}
        labels={recentWeeks.map((col) => String(Number(col[0]!.date.slice(8))))}
        label={t('progress.perWeek')}
      />
    </section>

    {#if records.length}<RecordsList {records} />{/if}
    {/if}
  {/if}

  {#if requestedExercise ? historyReady : streak && cards.shown >= 6 && !fresh}
    <section class="card">
      <SectionHeader title={t('progress.byExercise')} />
      {#if !requestedExercise && exercises.length === 0}
        <p class="muted">{t('progress.noExercises')}</p>
      {:else}
        {#if requestedExercise}
          <strong class="ex-name">{exerciseName(exercises.find((ex) => ex.id === exerciseId)?.name ?? '')}</strong>
        {:else}
        <label>
          {t('progress.exercise')}
          <Select bind:value={exerciseId} options={exercises.map((ex) => ({ value: ex.id, label: exerciseName(ex.name) }))} onchange={loadHistory} />
        </label>
        {/if}
        {#if points.length === 0}
          <p class="muted">{t('progress.noData')}</p>
        {:else}
          <!-- Variant 2 (DR-0037): the shared per-session bars; the metric tabs sit between tiles and bars. -->
          <SessionBars {values} dates={points.map((p) => p.date)} {unit} label={metric === 'weight' ? t('progress.maxWeight') : t('progress.volume')}>
            {#snippet controls()}
              <Segmented
                style="margin: 0.75rem 0"
                ariaLabel={t('progress.metric')}
                bind:value={metric}
                options={[
                  { value: 'weight', label: t('progress.maxWeight') },
                  { value: 'volume', label: t('progress.volume') },
                ]}
              />
            {/snippet}
          </SessionBars>
        {/if}
        <Segmented
          style="margin: 0.75rem 0"
          ariaLabel={t('progress.range')}
          bind:value={range}
          options={RANGES.map((r) => ({ value: r.value, label: t(r.label) }))}
          onchange={() => loadHistory()}
        />
      {/if}
    </section>
  {:else if !error && !streak}
    <Skeleton variant="card" rows={3} height={180} />
  {/if}
</main>

{#if logDay}
  <LogDaySheet day={logDay} onclose={() => (logDay = null)} />
{/if}

<AppNav />

<style>
  .ex-name {
    display: block;
    margin-bottom: 0.5rem;
    font-size: 1.5rem;
    font-weight: 600;
    letter-spacing: -0.02em;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr));
    gap: 0.75rem;
    margin-bottom: 0.75rem;
  }
  .first {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    gap: 0.75rem;
    margin-bottom: 0.75rem;
    padding-block: 1.75rem;
    text-align: center;
  }
  .first-mark {
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: var(--accent-soft);
    color: var(--accent-hi);
  }
  .first h2,
  .first p {
    margin: 0;
    text-wrap: balance;
  }
  .first p {
    max-width: min(34ch, 100%);
    color: var(--muted);
  }
  .first-go {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    min-height: 48px;
    margin-top: 0.25rem;
    padding: 0.5rem 1.5rem;
    border-radius: 999px;
    background: var(--accent);
    color: var(--accent-ink);
    font-weight: 650;
    text-decoration: none;
  }
  .past-hint {
    margin: 0.75rem 0 0;
    font-size: var(--t-sm);
  }
  .year-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }
  .heat-wrap {
    display: flex;
    gap: 0.4rem;
  }
  .labels,
  .col {
    display: grid;
    grid-template-rows: 16px repeat(7, 18px);
    gap: 4px;
  }
  .labels span {
    font-size: var(--t-xs);
    color: var(--muted);
    line-height: 18px;
  }
  .heat {
    display: flex;
    gap: 4px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .heat::-webkit-scrollbar {
    display: none;
  }
  .m {
    font-size: var(--t-xs);
    color: var(--muted);
    white-space: nowrap;
    width: 18px;
    overflow: visible;
  }
  .cell {
    width: 18px;
    height: 18px;
    border-radius: 5px;
    background: var(--surface-hi);
  }
  button.cell {
    min-height: 0;
    padding: 0;
    box-shadow: none;
  }
  /* DR-0037 roles: trained days in burnt tones; orange stays for "now". */
  .cell.on {
    background: var(--done);
    box-shadow: inset 0 0 0 1.5px var(--done-edge);
  }
  .cell.frozen {
    background: var(--freeze);
  }
  .freeze {
    display: grid;
    gap: 0.75rem;
    margin-bottom: 0.75rem;
  }
  .freeze button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
  }
  .freeze p {
    margin: 0;
  }
  .cell.future {
    background: transparent;
  }
  .chart-sub {
    margin: 0.2rem 0 1rem;
    font-size: var(--t-sm);
  }
</style>
