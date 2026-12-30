<script lang="ts">
  import ExerciseHero from '#lib/components/ExerciseHero.svelte';
  import BackLink from '#lib/components/BackLink.svelte';
  import LoadError from '#lib/components/LoadError.svelte';
  import SectionHeader from '#lib/components/SectionHeader.svelte';
  import Segmented from '#lib/components/Segmented.svelte';
  import StatTile from '#lib/components/StatTile.svelte';
  import RecordsList from '#lib/components/RecordsList.svelte';
  import SessionBars from '#lib/components/SessionBars.svelte';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { exerciseName } from '#lib/exercise-name';
  import { distanceUnit, toDistance } from '#lib/distance';
  import { clock } from '#lib/timed';
  import { muscle } from '#lib/labels';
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
    libraryExerciseDtoSchema,
    personalRecordsResponseSchema,
    streakSchema,
    type CalendarDayDto,
    type ChartPointDto,
    type DateRange,
    type ExerciseDto,
    type LibraryExerciseDto,
    type PersonalRecordDto,
    type StreakDto,
  } from '@gym-up/contracts';
  import { api, ApiRequestError, NetworkError } from '#lib/api/client';
  import { cachedGet, invalidateCache } from '#lib/offline/cache';
  import { inSteps } from '#lib/in-steps.svelte';
  import { localDay } from '#lib/dates';
  import { sharePicture } from '#lib/share';
  import { yearRecap } from '#lib/year-recap';
  import { yearGrid } from '#lib/year-grid';
  import { session } from '#lib/session';
  import AppNav from '#lib/components/AppNav.svelte';
  import ColumnChart from '#lib/components/ColumnChart.svelte';
  import LogDaySheet from '#lib/components/LogDaySheet.svelte';
  import FirstStep from '#lib/components/FirstStep.svelte';
  import Icon from '#lib/components/Icon.svelte';

  const RANGES: Array<{ value: DateRange; label: MessageKey }> = [
    { value: '7d', label: 'progress.range7' },
    { value: '30d', label: 'progress.range30' },
    { value: 'all', label: 'progress.rangeAll' },
  ];

  // Raw: answers are only ever replaced whole.
  let streak = $state.raw<StreakDto | null>(null);
  let calendar = $state.raw<CalendarDayDto[]>([]);
  /** Until it arrives nothing is counted: a zero would not be true, and a trained day would look free to log. */
  let calendarReady = $state(false);
  // DR-0032: yesterday's missed training day can be frozen once per week.
  let freezing = $state(false);
  async function freezeStreak() {
    if (freezing) return;
    freezing = true;
    try {
      streak = await api('/progress/streak/freeze', { method: 'POST', schema: streakSchema });
      await invalidateCache(['/progress/streak']);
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
  const dayFormat = $derived(new Intl.DateTimeFormat(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' }));
  const dayName = (ymd: string) => dayFormat.format(new Date(`${ymd}T12:00:00`));
  const DAYS = $derived(t('progress.dayLabels').split(','));
  const now = new Date();
  // The person's calendar, as the server counts it (DR-0046).
  const today = localDay(now);
  const monthKey = today.slice(0, 7);
  const yearKey = today.slice(0, 4);

  const done = $derived(new Set(calendar.filter((d) => d.hasWorkout).map((d) => d.date)));
  /** Workouts, not days: two on one day are two, as in the history. The week counts days, like its goal. */
  const workoutsIn = (prefix: string) => calendar.reduce((n, d) => (d.hasWorkout && d.date.startsWith(prefix) ? n + (d.workouts ?? 1) : n), 0);
  const thisMonth = $derived(workoutsIn(monthKey));
  const thisYear = $derived(workoutsIn(yearKey));

  let sharing = $state(false);
  /** The year as a picture to share; its text says the same for a phone that cannot send one. */
  async function shareYear() {
    if (sharing) return;
    const recap = yearRecap(calendar, yearKey);
    if (!recap.best) return;
    sharing = true;
    try {
      const best = `${monthName(recap.best.month, 'long')} · ${recap.best.workouts}`;
      const workouts = recap.workouts.toLocaleString(dateLocale());
      await sharePicture(t('progress.shareYearText', { year: yearKey, n: workouts, unit: tn('progress.unitWorkouts', recap.workouts), days: recap.days.length, month: monthName(recap.best.month, 'long') }), async () => {
        const { drawYearCard } = await import('#lib/share-card');
        return drawYearCard({
          label: t('progress.yearRecap'),
          year: yearKey,
          total: { value: workouts, unit: tn('progress.unitWorkouts', recap.workouts) },
          stats: [
            { label: t('progress.daysTrained'), value: String(recap.days.length) },
            { label: t('progress.activeWeeks'), value: String(recap.weeks) },
            { label: t('progress.bestMonth'), value: best },
          ],
          days: recap.days,
          months: Array.from({ length: 12 }, (_, m) => monthName(m, 'short').replace('.', '')),
        });
      });
    } finally {
      sharing = false;
    }
  }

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
    const el = heat;
    // On the next frame, still before it is painted: read now, it would lay the whole screen out one time more.
    const frame = el && requestAnimationFrame(() => (el.scrollLeft = el.scrollWidth));
    return () => frame && cancelAnimationFrame(frame);
  });
  let exercises = $state.raw<ExerciseDto[]>([]);
  let records = $state.raw<PersonalRecordDto[]>([]);
  const requestedExercise = $derived(page.params.exercise);
  /** The exercise this screen is about, when it was opened for one: it is the heading. */
  let detail = $state.raw<LibraryExerciseDto | null>(null);
  /** Its name and muscle from the trained exercises, when the library no longer gives the detail. */
  const listed = $derived(exercises.find((x) => x.id === requestedExercise));
  let headReady = $state(false);
  /** The exercises and the first chart were asked for and answered: only then can the card say there is nothing. */
  let historyReady = $state(false);
  let exerciseId = $state('');
  let range = $state<DateRange>('30d');
  type Metric = 'weight' | 'strength' | 'volume' | 'distance';
  let picked = $state<Metric>('weight');
  let points = $state.raw<ChartPointDto[]>([]);
  const chartKnown = $derived(historyReady || points.length > 0);
  let error = $state<string | null>(null);
  /** Something on the screen is missing because it could not be loaded: the message offers to try again. */
  let incomplete = $state(false);
  let stale = $state(false);

  const unit = $derived(session.user?.weightUnit ?? 'kg');
  /** Pull-ups or push-ups without added weight: nothing in kilos ever moves, the reps do (as in the records). */
  const byTime = $derived(points.some((p) => p.seconds));
  const byReps = $derived(!byTime && points.length > 0 && points.every((p) => p.weight === 0 && p.reps !== undefined));
  const metrics = $derived<{ value: Metric; label: string }[]>([
    { value: 'weight', label: t(byTime ? 'progress.longestSet' : byReps ? 'progress.bestSet' : 'progress.maxWeight') },
    // More reps with the same weight is progress too, and the heaviest set does not show it.
    ...(!byTime && !byReps && points.some((p) => p.e1rm) ? [{ value: 'strength' as const, label: t('progress.strength') }] : []),
    { value: 'volume', label: t(byTime ? 'progress.totalTime' : byReps ? 'progress.totalReps' : 'progress.volume') },
    ...(points.some((p) => p.totalDistanceM) ? [{ value: 'distance' as const, label: t('workout.distance') }] : []),
  ]);
  /** The one picked, unless the exercise now chosen does not have it. */
  const metric = $derived<Metric>(metrics.some((m) => m.value === picked) ? picked : 'weight');
  const byClock = $derived(byTime && metric !== 'distance');
  /** Days noted in reps before times existed cannot stand next to a time, nor days without a distance next to one. */
  const drawn = $derived(metric === 'distance' ? points.filter((p) => p.totalDistanceM) : metric === 'strength' ? points.filter((p) => p.e1rm) : byTime ? points.filter((p) => p.seconds) : points);
  /** Weights keep the quarter kilo; a session's volume reads better whole. */
  const convert = (kg: number) => {
    if (metric === 'volume') return toDisplayVolume(kg, unit);
    return Math.round(toDisplay(kg, unit) * 100) / 100;
  };
  const values = $derived(
    metric === 'strength' ? drawn.map((p) => Math.round(toDisplay(p.e1rm!, unit) * 2) / 2) : metric === 'distance' ? drawn.map((p) => toDistance(p.totalDistanceM!, unit)) : byTime ? drawn.map((p) => (metric === 'weight' ? p.seconds : p.totalSeconds) ?? 0) : byReps ? points.map((p) => (metric === 'weight' ? p.reps : p.totalReps) ?? 0) : points.map((p) => convert(metric === 'weight' ? p.weight : p.volume)),
  );

  const reason = (e: unknown, fallback: string) =>
    e instanceof NetworkError ? t('progress.offlineEmpty') : e instanceof ApiRequestError ? e.message : fallback;
  function fail(e: unknown, fallback: string) {
    error = reason(e, fallback);
  }
  /** The chart failed on its own: said in its card, where the exercise and the range were chosen. */
  let historyError = $state<string | null>(null);

  async function loadHistory() {
    if (!exerciseId) {
      points = [];
      return;
    }
    const path = `/progress/exercises/${exerciseId}/history?range=${range}`;
    // A slow answer for an exercise or range no longer chosen must not replace the chosen one.
    const wanted = () => path === `/progress/exercises/${exerciseId}/history?range=${range}`;
    let saved = false;
    historyError = null;
    try {
      const res = await cachedGet(path, exerciseHistoryResponseSchema, { onCached: (c) => wanted() && ((points = c.data), (saved = true)) });
      if (!wanted()) return;
      points = res.data;
      stale ||= res.stale;
    } catch (e) {
      if (!wanted()) return;
      // What is on screen belongs to the exercise or range chosen before.
      if (!saved) points = [];
      historyError = reason(e, t('progress.historyError'));
    }
  }

  /** Loads one part of the screen and shows it as soon as it arrives: a slow or failed one does not hold the others. */
  async function part<T>(path: string, schema: Parameters<typeof cachedGet<T>>[1], show: (data: T) => void): Promise<boolean> {
    try {
      const res = await cachedGet(path, schema, { onCached: (c) => show(c.data) });
      show(res.data);
      stale ||= res.stale;
      return true;
    } catch (e) {
      incomplete = true;
      fail(e, t('progress.loadError'));
      return false;
    }
  }

  async function loadHead(id: string) {
    try {
      detail = (await cachedGet(`/exercises/${id}`, libraryExerciseDtoSchema, { onCached: (c) => (detail = c.data) })).data;
    } catch {
      if (!detail) {
        // The chart says on its own whether it could be loaded: a missing figure is not worth a second message.
        await cachedGet('/progress/exercises', exerciseListResponseSchema, { onCached: (c) => (exercises = c.data) })
          .then((r) => (exercises = r.data))
          .catch(() => {});
      }
    }
    headReady = true;
  }

  async function loadChart() {
    const loaded = await part('/progress/exercises', exerciseListResponseSchema, (list) => {
      exercises = list;
      exerciseId ||= list[0]?.id ?? '';
    });
    if (!loaded) return;
    // The person may have picked another one from the saved list meanwhile.
    if (!exercises.some((x) => x.id === exerciseId)) exerciseId = exercises[0]?.id ?? '';
    await loadHistory();
    historyReady = true;
  }

  onMount(async () => {
    if (!(await session.require())) return;
    if (requestedExercise) {
      exerciseId = requestedExercise;
      range = 'all';
      void loadHead(requestedExercise);
      await loadHistory();
      historyReady = true;
      return;
    }
    // On its own: without its answer the rest of the screen is still useful.
    cachedGet('/progress/records', personalRecordsResponseSchema, { onCached: (r) => (records = r.data) })
      .then((r) => (records = r.data))
      .catch(() => {});
    void part('/progress/streak', streakSchema, (data) => (streak = data));
    void part('/progress/calendar?days=371', calendarResponseSchema, (days) => ((calendar = days), (calendarReady = true)));
    void loadChart();
  });
</script>

<main>
  {#if requestedExercise}
    <!-- Reached from the records, the library or a workout under way: back means where the person was. -->
    <BackLink href="/progress" label={t('common.back')} anywhere />
  {/if}
  {#if detail}
    <ExerciseHero inset exercise={detail} name={exerciseName(detail.name)} />
  {:else if listed}
    <ExerciseHero inset exerciseId={listed.id} catalogName={listed.name} name={exerciseName(listed.name)} primary={listed.muscleGroup} top={muscle(listed.muscleGroup)} />
  {:else if requestedExercise && !headReady}
    <Skeleton variant="card" rows={1} height={212} />
  {:else}
    <h1>{t('nav.progress')}</h1>
  {/if}
  {#if stale}<p class="muted">{t('progress.stale')}</p>{/if}
  {#if error}<LoadError message={error} retry={incomplete} />{/if}

  {#if streak}
    {#if fresh}
      <!-- Nothing to measure yet: one way forward instead of a wall of zeros. -->
      <FirstStep icon="chart" title={t('progress.firstTitle')} text={t('progress.firstText')} href="/dashboard" action={t('progress.firstGo')} />
    {:else}
    <div class="tiles">
      <!-- Tablero tiles (DR-0037): the number is the tile; the caption says what it counts. -->
      <StatTile href="/history" label={t('progress.currentStreak')} value={streak.weeks} unit={tn('progress.unitWeeks', streak.weeks)} tone="ember" size="lg" />
      <StatTile href="/history" label={t('progress.thisWeek')} value={calendarReady ? thisWeek : '–'} unit={streak.weekTarget ? `/${streak.weekTarget}` : tn('progress.unitWorkouts', thisWeek)} size="lg" />
      <StatTile href="/history" label={monthName(now.getMonth(), 'long').replace(/^./, (c) => c.toUpperCase())} value={calendarReady ? thisMonth : '–'} unit={tn('progress.unitWorkouts', thisMonth)} size="lg" />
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
        <SectionHeader title={calendarReady ? tn('progress.workouts', thisYear) : `– ${tn('progress.unitWorkouts', 0)}`} />
        <span class="muted">{yearKey}</span>
        {#if calendarReady && thisYear}
          <button type="button" class="share-year" disabled={sharing} aria-label={t('progress.shareYear', { year: yearKey })} onclick={shareYear}><Icon name="share" size={20} /></button>
        {/if}
      </div>
      <div class="heat-wrap">
        <div class="labels" aria-hidden="true">
          <span></span>
          {#each DAYS as d, i (i)}<span>{d}</span>{/each}
        </div>
        <div class="heat" bind:this={heat} role="group" aria-label={t('progress.yearLabel')}>
          {#each weeks as col, i (col[0]!.date)}
            <div class="col">
              <span class="m">{monthLabels[i]}</span>
              {#each col as day (day.date)}
                {#if !day.future && day.date >= sixtyDaysAgo}
                  <button type="button" class="cell" disabled={!calendarReady} class:on={done.has(day.date)} class:frozen={frozen.has(day.date)} title={dayName(day.date)} aria-label={t(done.has(day.date) ? 'progress.openDay' : 'logDay.title', { day: dayName(day.date) })} onclick={() => openDay(day.date)}></button>
                {:else}
                  <span class="cell" class:on={done.has(day.date)} class:frozen={frozen.has(day.date)} class:future={day.future} title={dayName(day.date)}></span>
                {/if}
              {/each}
            </div>
          {/each}
        </div>
      </div>
      {#if fresh}<p class="muted past-hint">{t('progress.firstPast')}</p>{/if}
    </section>

    {#if !fresh && !(calendarReady && cards.shown >= 4) && !error}
      <Skeleton variant="card" rows={3} height={260} />
    {:else if !fresh && calendarReady}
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

  {#if chartKnown && (requestedExercise || (streak && cards.shown >= 6 && !fresh))}
    <section class="card">
      <SectionHeader title={requestedExercise ? t('nav.progress') : t('progress.byExercise')} />
      {#if !requestedExercise && exercises.length === 0}
        <p class="muted">{t('progress.noExercises')}</p>
      {:else}
        {#if !requestedExercise}
        <label>
          {t('progress.exercise')}
          <Select bind:value={exerciseId} options={exercises.map((ex) => ({ value: ex.id, label: exerciseName(ex.name) }))} onchange={loadHistory} />
        </label>
        {/if}
        {#if historyError}<LoadError message={historyError} retry={!points.length} onretry={loadHistory} />{/if}
        {#if points.length === 0 && historyError}
          <!-- Unknown, not "no data". -->
        {:else if points.length === 0}
          <p class="muted">{t('progress.noData')}</p>
        {:else}
          <!-- Variant 2 (DR-0037): the shared per-session bars; the metric tabs sit between tiles and bars. -->
          <SessionBars {values} dates={drawn.map((p) => p.date)} format={byClock ? clock : undefined} unit={metric === 'distance' ? distanceUnit(unit) : byTime ? '' : byReps ? tn('progress.repsUnit', 2) : unit} label={metrics.find((m) => m.value === metric)!.label}>
            {#snippet controls()}
              <Segmented
                style="margin: 0.75rem 0"
                ariaLabel={t('progress.metric')}
                value={metric}
                onchange={(v) => (picked = v)}
                options={metrics}
              />
            {/snippet}
          </SessionBars>
          {#if metric === 'strength'}<p class="muted chart-sub">{t('progress.strengthHint')}</p>{/if}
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
  {:else if !error && !fresh}
    {#if streak || requestedExercise}
      <Skeleton variant="card" rows={1} height={420} />
    {:else}
      <!-- The shape of what comes: four tiles, the year and the weeks. -->
      <div class="tiles" aria-hidden="true">
        {#each [0, 1, 2, 3] as i (i)}<Skeleton variant="card" rows={1} height={98} />{/each}
      </div>
      <Skeleton variant="card" rows={2} height={255} />
    {/if}
  {/if}
</main>

{#if logDay}
  <LogDaySheet day={logDay} onclose={() => (logDay = null)} />
{/if}

<AppNav />

<style>
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr));
    gap: 0.75rem;
    margin-bottom: 0.75rem;
  }
  .past-hint {
    margin: 0.75rem 0 0;
    font-size: var(--t-sm);
  }
  .year-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.5rem;
  }
  .year-head > .muted {
    margin-left: auto;
  }
  .share-year {
    display: grid;
    place-items: center;
    flex: none;
    align-self: center;
    width: 44px;
    height: 44px;
    margin: -0.8rem -0.6rem -0.2rem -0.25rem;
    padding: 0;
    border: 0;
    background: none;
    box-shadow: none;
    color: var(--accent-hi);
  }
  .heat-wrap {
    display: flex;
    gap: 0.4rem;
  }
  .labels,
  .col {
    display: grid;
    grid-template-rows: max(16px, 1rem) repeat(7, 18px);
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
    position: relative;
    min-height: 0;
    padding: 0;
    box-shadow: none;
  }
  /* No dead gaps between days. */
  button.cell::after {
    content: '';
    position: absolute;
    inset: -2px;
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
