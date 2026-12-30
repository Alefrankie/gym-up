<script lang="ts">
  import { clock } from '#lib/timed';
  import LoadError from '#lib/components/LoadError.svelte';
  import { bigVolume } from '#lib/weight';
  import { dayLabel, focusLabel } from '#lib/plan-names';
  import StatTile from '#lib/components/StatTile.svelte';
  import { exerciseName } from '#lib/exercise-name';
  import MuscleFigure from '#lib/components/MuscleFigure.svelte';
  import LiveDot from '#lib/components/LiveDot.svelte';
  import ColumnChart from '#lib/components/ColumnChart.svelte';
  import WeekSheet from '#lib/components/WeekSheet.svelte';
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import { slide } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import {
    calendarResponseSchema,
    streakSchema,
    userSchema,
    programDetailDtoSchema,
    programListResponseSchema,
    todayWorkoutResponseSchema,
    workoutHistoryResponseSchema,
    type CalendarDayDto,
    type TodayWorkoutResponse,
    type WorkoutHistoryItemDto,
  workoutDetailSchema,
  type RoutineExerciseDto,
  } from '@gym-up/contracts';
  import { api, ApiRequestError, NetworkError } from '#lib/api/client';
  import { longDate } from '#lib/dates';
  import { muscleLoad } from '#lib/muscle-load';
  import type { ZodType } from 'zod';
  import { cachedGet } from '#lib/offline/cache';
  import { getActiveWorkoutId, loadSnapshot } from '#lib/offline/workout-session';
  import { beginWorkout, isDiscarded, startFreeSession } from '#lib/offline/start-workout';
  import { askReplace } from '#lib/replace-workout';
  import { session } from '#lib/session';
  import { sessionSummary } from '#lib/workout-math';
  import ActiveWorkoutCard from '#lib/components/ActiveWorkoutCard.svelte';
  import AppNav from '#lib/components/AppNav.svelte';
  import ExerciseRow from '#lib/components/ExerciseRow.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import SupplementsCard from '#lib/components/SupplementsCard.svelte';
  import MuscleCoverage from '#lib/components/MuscleCoverage.svelte';
  import ProgressRing from '#lib/components/ProgressRing.svelte';
  import { formatCompactDuration, isMeaningfulDuration } from '#lib/history-month';
  import LogDaySheet from '#lib/components/LogDaySheet.svelte';
  import WorkoutHistoryRow from '#lib/components/WorkoutHistoryRow.svelte';
  import { coachLine, speakSample } from '#lib/coach/coach.svelte';
  import { coachVoice } from '#lib/coach/voice.svelte';
  import { coachRecordings } from '#lib/coach/recordings.svelte';
  import type { PickedLine } from '#lib/coach/pick';
  import { dayOf, localDay, relativeDay } from '#lib/dates';
  import { routineForDate } from '#lib/weekday-routine';
  import { dateLocale, i18n, t, tn } from '#lib/i18n';

  let today = $state<TodayWorkoutResponse | null>(null);
  // The day picked on the week strip to log a workout for.
  let logDay = $state<string | null>(null);
  // A day already trained opens what was done (to review or fix it); an empty one offers to log a routine.
  function openDay(date: string) {
    const done = calendar.find((d) => d.date === date)?.workoutId;
    if (done) void goto(`/workout/${done}`);
    else logDay = date;
  }
  let stale = $state(false);
  let live = $state(false);
  let error = $state<string | null>(null);
  let busy = $state(false);
  let showExercises = $state(false);
  let calendar = $state<CalendarDayDto[]>([]);
  /** The week's figures are unknown until their data arrives: a dash, never a 0 that looks like a real count. */
  let calendarReady = $state(false);
  let historyReady = $state(false);
  // Frozen days (DR-0032) show on the week strip like on /progress.
  let frozenDays = $state<string[]>([]);
  let recent = $state<WorkoutHistoryItemDto[]>([]);
  let historyItems = $state<WorkoutHistoryItemDto[]>([]);

  // The Coach's line, in the user's tone (known once the session is loaded).
  let quote = $state<PickedLine | null>(null);
  const dateLabel = longDate().replace(/^./, (c) => c.toUpperCase());

  /** First visit: asks once whether the Coach should talk; the answer is remembered and editable in Settings. */
  /** Users who never picked how the Coach addresses them get asked once (as a man or as a woman). */
  let addressError = $state(false);
  let addressBusy = $state<'m' | 'f' | null>(null);
  async function answerAddress(form: 'm' | 'f') {
    if (addressBusy) return;
    addressBusy = form;
    addressError = false;
    try {
      await session.set(await api('/auth/me', { method: 'PATCH', body: { addressForm: form }, schema: userSchema }));
      quote = coachLine('home');
    } catch {
      addressError = true;
    } finally {
      addressBusy = null;
    }
  }

  function answerVoice(on: boolean) {
    coachVoice.set(on);
    if (on) coachVoice.prewarm(i18n.locale);
    // Only on the tap: a sample so the user hears what they turned on.
    if (on) speakSample(quote);
  }

  // A workout cancelled here but not yet discarded on the server is not "in progress" any more.
  const clean = (d: TodayWorkoutResponse): TodayWorkoutResponse =>
    d.kind === 'workout_day' && d.existingWorkoutId && isDiscarded(d.existingWorkoutId) ? { ...d, workoutStatus: 'not_started', existingWorkoutId: null } : d;

  onMount(async () => {
    if (!(await session.require())) return;
    // The line of the day is text only: the Coach does not talk when the app opens.
    quote = coachLine('home');
    // Lines recorded in the voice studio for this tone, ready before the workout (and offline).
    if (coachVoice.enabled && session.user) void coachRecordings.prefetch(session.user.coachTone);
    // A workout under way takes the top card; then today's routine would only repeat it.
    void getActiveWorkoutId().then(async (id) => {
      const s = id ? await loadSnapshot(id) : undefined;
      live = !!s && s.status === 'in_progress';
    });
    // Charts and history fill in as they arrive; none of them blocks the screen.
    void cachedGet('/progress/calendar?days=56', calendarResponseSchema, { onCached: (c) => ((calendar = c.data), (calendarReady = true)) })
      .then((r) => ((calendar = r.data), (calendarReady = true)))
      .catch(() => {});
    void cachedGet('/progress/streak', streakSchema, { onCached: (c) => (frozenDays = c.data.frozenDays) })
      .then((r) => (frozenDays = r.data.frozenDays))
      .catch(() => {});
    void cachedGet('/workouts?page=1', workoutHistoryResponseSchema, { onCached: (c) => ((historyItems = c.data.items), (recent = c.data.items.slice(0, 3)), (historyReady = true)) })
      .then((r) => ((historyItems = r.data.items), (recent = r.data.items.slice(0, 3)), (historyReady = true)))
      .catch(() => {});
    const suggestion = cachedGet('/workouts/today', todayWorkoutResponseSchema, { onCached: (c) => (today = clean(c.data)) });
    // In parallel with today's suggestion, so a weekday program never flashes the rotation's pick first.
    void followWeekday(suggestion);
    try {
      const res = await suggestion;
      today = clean(res.data);
      stale = res.stale;
    } catch (e) {
      error =
        e instanceof NetworkError
          ? t('home.noDataOffline')
          : e instanceof ApiRequestError
            ? e.message
            : t('home.loadError');
    }
  });


  // Weekday programs: Home shows the routine named after today, not the next one in the rotation.
  let planned = $state<Extract<TodayWorkoutResponse, { kind: 'workout_day' }>[]>([]);
  // The routine coming up after today's (shown on rest days and once today's is done).
  let nextUp = $state<{ id: string; name: string; weekday: number } | null>(null);
  // The plan of the routine coming up: once today's is done, its card shows what comes next.
  let nextPlan = $state<Extract<TodayWorkoutResponse, { kind: 'workout_day' }> | null>(null);
  let restDay = $state(false);
  let byWeekday = $state(false);
  // Until the program's weekdays are known, the rotation's suggestion may be the wrong day (e.g. Friday on a Saturday rest day).
  let scheduleReady = $state(false);
  // Active program, so today's card can open its routine to edit.
  let activeProgramId = $state<string | null>(null);
  const editHref = (routineId: string, exerciseId?: string) =>
    activeProgramId ? `/programs/${activeProgramId}/${routineId}${exerciseId ? `?exercise=${encodeURIComponent(exerciseId)}` : ''}` : undefined;

  /** The saved copy when there is one (same frame), else the network's; the fetch still refreshes the cache. */
  const savedFirst = <T,>(path: string, schema: ZodType<T>) =>
    new Promise<T>((resolve, reject) => {
      cachedGet(path, schema, { onCached: (c) => resolve(c.data) }).then((r) => resolve(r.data), reject);
    });

  async function followWeekday(suggestion: Promise<unknown>) {
    try {
      // The schedule changes rarely: paint it from the saved program so today's card never waits on the network.
      let list = await savedFirst('/programs', programListResponseSchema);
      if (!list.activeProgramId) {
        // A new account gets its first program from today's suggestion, so ask again once that has answered.
        await suggestion;
        list = (await cachedGet('/programs', programListResponseSchema)).data;
      }
      if (!list.activeProgramId) return;
      activeProgramId = list.activeProgramId;
      const program = await savedFirst(`/programs/${list.activeProgramId}`, programDetailDtoSchema);
      const pick = routineForDate(program.routines, new Date());
      if (!pick) return;
      byWeekday = true;
      nextUp = pick.next && pick.nextWeekday !== null ? { id: pick.next.id, name: pick.next.name, weekday: pick.nextWeekday } : null;
      if (nextUp) {
        const nextId = nextUp.id;
        const keep = (d: TodayWorkoutResponse) => (nextPlan = d.kind === 'workout_day' ? d : null);
        // Extra detail only: without it the card still names the next routine.
        void cachedGet(`/workouts/routine/${nextId}`, todayWorkoutResponseSchema, { onCached: (c) => keep(c.data) })
          .then((r) => keep(r.data))
          .catch(() => {});
      }
      if (pick.matches.length === 0) {
        restDay = true;
        return;
      }
      const fetchRoutine = async (routineId: string) => {
        const response = await cachedGet(`/workouts/routine/${routineId}`, todayWorkoutResponseSchema, {
          onCached: (c) => {
            const item = clean(c.data);
            if (item.kind !== 'workout_day') return;
            planned = [...planned.filter((p) => p.routineDay.id !== routineId), item];
          },
        });
        const item = clean(response.data);
        return item.kind === 'workout_day' ? item : null;
      };
      planned = (await Promise.all(pick.matches.map((routine) => fetchRoutine(routine.id)))).filter(
        (routine): routine is Extract<TodayWorkoutResponse, { kind: 'workout_day' }> => routine !== null,
      );
    } catch {
      /* offline with nothing saved: keep the rotation's suggestion */
    } finally {
      scheduleReady = true;
    }
  }

  const weekdayName = (d: number) => {
    const ref = new Date(2024, 0, 7 + d); // 7 Jan 2024 was a Sunday
    return ref.toLocaleDateString(dateLocale(), { weekday: 'long' });
  };

  /** Starts (or resumes) today's workout and opens the chosen exercise, or the first one. */
  async function start(w: Extract<TodayWorkoutResponse, { kind: 'workout_day' }>, exerciseId?: string) {
    if (busy) return;
    busy = true;
    error = null;
    try {
      const id = await beginWorkout(w);
      const first = exerciseId ?? w.exercises[0]?.exerciseId;
      await goto(first ? `/workout/${id}/${first}` : `/workout/${id}`);
    } catch {
      error = t('home.startError');
      busy = false;
    }
  }

  /** Starts an ad-hoc free workout with no routine (works offline from the first tap). */
  async function startFree() {
    if (busy) return;
    busy = true;
    error = null;
    try {
      const out = await startFreeSession(askReplace(t('workout.freeSessionName')), session.user?.weightUnit ?? 'kg');
      if (out.kind === 'started') {
        await goto(`/workout/${out.workoutId}`);
        return;
      }
      busy = false;
    } catch {
      error = t('home.startError');
      busy = false;
    }
  }
  let coachOpen = $state(false);
  /** Workouts per week over the last 8 weeks (Monday-first weeks, oldest first). */
  const perWeek = $derived.by(() => {
    const on = calendar.filter((d) => d.hasWorkout).map((d) => d.date);
    const now = new Date();
    const monday = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    return Array.from({ length: 8 }, (_, i) => {
      const from = new Date(monday);
      from.setUTCDate(monday.getUTCDate() - (7 - i) * 7);
      const to = new Date(from);
      to.setUTCDate(from.getUTCDate() + 7);
      const a = from.toISOString().slice(0, 10);
      const b = to.toISOString().slice(0, 10);
      return {
        label: i === 7 ? t('home.nowWeek') : from.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', ''),
        value: on.filter((d) => d >= a && d < b).length,
      };
    });
  });
  let weekOpen = $state(false);
  const serverLive = $derived(historyItems.find((w) => w.status === 'in_progress' && !isDiscarded(w.id)) ?? null);
  // By id: the history arrives twice (saved, then fresh) and the same workout must not be asked for again.
  const serverLiveId = $derived(serverLive?.id ?? null);
  /** The plan of a workout started on another device: its routine's exercises and the sets already logged. */
  let remote = $state<{ id: string; exercises: RoutineExerciseDto[]; done: Map<string, number> } | null>(null);
  $effect(() => {
    const workoutId = serverLiveId;
    if (!workoutId || live) return;
    type Detail = import('@gym-up/contracts').WorkoutDetailDto;
    // Saved copies paint at once (stale-while-revalidate); the network answer replaces them when it lands.
    const apply = (detail: Detail, routine: TodayWorkoutResponse | null) => {
      const done = new Map<string, number>();
      for (const e of detail.entries) if (e.completed && !e.dropIndex) done.set(e.exerciseId, (done.get(e.exerciseId) ?? 0) + 1);
      remote = { id: workoutId, exercises: routine?.kind === 'workout_day' ? routine.exercises : [], done };
    };
    const routineFor = async (detail: Detail, cachedOnly: boolean) => {
      const id = detail.workout.routineDayId;
      if (!id) return apply(detail, null);
      let painted = false;
      const r = cachedGet(`/workouts/routine/${id}`, todayWorkoutResponseSchema, {
        onCached: (hit) => ((painted = true), apply(detail, hit.data)),
      });
      if (cachedOnly) return;
      try {
        apply(detail, (await r).data);
      } catch {
        if (!painted) apply(detail, null);
      }
    };
    void (async () => {
      try {
        const res = await cachedGet(`/workouts/${workoutId}`, workoutDetailSchema, { onCached: (hit) => void routineFor(hit.data, true) });
        await routineFor(res.data, false);
      } catch {
        remote = null;
      }
    })();
  });
  const remoteNext = $derived(remote?.exercises.find((e) => (remote!.done.get(e.exerciseId) ?? 0) < e.targetSets) ?? null);
  const remoteTotal = $derived(remote?.exercises.reduce((n, e) => n + e.targetSets, 0) ?? 0);
  const remoteDone = $derived(remote ? [...remote.done.values()].reduce((a, b) => a + b, 0) : 0);
  // Monday-first week on the phone's calendar.
  const weekDays = $derived.by(() => {
    const now = new Date();
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => localDay(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)));
  });
  const trainedDays = $derived(new Set(calendar.filter((d) => d.hasWorkout).map((d) => d.date)));
  const weekDone = $derived(weekDays.filter((d) => trainedDays.has(d)).length);
  const weekTarget = $derived(today?.kind === 'workout_day' && today.week?.target ? today.week.target : 5);
  /**
   * Completed volume this week, and last week up to the same day, in kg, from the history page already loaded.
   * Half a week against a whole one would always read as a drop. Today counts once it is trained.
   */
  const weekVolume = $derived.by(() => {
    const done = historyItems.filter((w) => w.status === 'completed');
    const day = (w: WorkoutHistoryItemDto) => localDay(new Date(w.workoutDate));
    const prevStart = localDay(new Date(new Date(weekDays[0] + 'T12:00:00').getTime() - 7 * 86_400_000));
    const sum = (from: string, to: string, of: (w: WorkoutHistoryItemDto) => number) => done.filter((w) => day(w) >= from && day(w) < to).reduce((n, w) => n + of(w), 0);
    const today = localDay();
    const through = new Date(new Date(today + 'T12:00:00').getTime() - (done.some((w) => day(w) === today) ? 6 : 7) * 86_400_000);
    const end = localDay(new Date(new Date(weekDays[6] + 'T12:00:00').getTime() + 86_400_000));
    const both = (of: (w: WorkoutHistoryItemDto) => number) => ({ now: sum(weekDays[0]!, end, of), prev: sum(prevStart, localDay(through), of) });
    const kilos = both((w) => w.totalVolume);
    if (kilos.now || kilos.prev) return { ...kilos, by: 'kilos' as const };
    // Weeks trained without weight add up in reps, or in time (planks, cardio): "0 kg" would say nothing was done.
    const reps = both((w) => w.totalReps ?? 0);
    if (reps.now || reps.prev) return { ...reps, by: 'reps' as const };
    const time = both((w) => w.totalSeconds ?? 0);
    return time.now || time.prev ? { ...time, by: 'time' as const } : { ...kilos, by: 'kilos' as const };
  });
  /** "Next up: Monday, on Monday." says the day twice when the routine is named after it. */
  function nextLine(next: { name: string; weekday: number }) {
    const day = weekdayName(next.weekday);
    // Routines are often named after a weekday in either language ("Monday" with the app in Spanish).
    const names = ['en-US', 'es-ES', 'pt-PT'].flatMap((l) => { const n = new Date(Date.UTC(2024, 0, 1 + ((next.weekday + 6) % 7))).toLocaleDateString(l, { weekday: 'long', timeZone: 'UTC' }).toLowerCase(); return n.endsWith('-feira') ? [n, n.replace(/-feira$/, '')] : [n]; });
    const same = [day.toLowerCase(), ...names].includes(next.name.trim().toLowerCase());
    return same ? t('home.nextOnSame', { day }) : t('home.nextOn', { name: next.name, day });
  }
  /** Today's finished workout from the history page already loaded, for the done card's figures. */
  const historyItem = (id: string | null | undefined) => (id ? (historyItems.find((h) => h.id === id) ?? null) : null);
  const weekLifted = $derived(
    weekVolume.by === 'kilos' ? bigVolume(weekVolume.now) : { value: weekVolume.by === 'time' ? clock(weekVolume.now) : weekVolume.now, decimals: 0, unit: undefined },
  );
</script>

<!-- Today's routine already done (DR-0037, variant D): a full ring and the session's figures lead to its summary;
     below, what comes next, or the week's close when nothing is scheduled. -->
{#snippet doneCard(href: string, name: string, item: WorkoutHistoryItemDto | null)}
  <a class="done-card" {href} aria-label={t('home.doneAria', { name })}>
    <span class="dc-row">
      <ProgressRing value={1} size={56} stroke={5.5}><span class="dc-check"><Icon name="check" size={22} /></span></ProgressRing>
      <span class="dc-head">
        <span class="dc-label">{t('home.doneToday')}</span>
        <strong>{name}</strong>
      </span>
      <span class="dc-chev"><Icon name="right" size={20} /></span>
    </span>
    {#if item}
      <span class="dc-facts">
        {#if isMeaningfulDuration(item.durationSeconds)}
          <span class="fact"><span class="k">{t('finish.duration')}</span><span class="v">{formatCompactDuration(item.durationSeconds)}</span></span>
        {/if}
        {#if item.totalVolume > 0}
          {@const lifted = bigVolume(item.totalVolume)}
          <span class="fact"><span class="k">{t('summary.volume')}</span><span class="v ember">{lifted.value.toLocaleString(dateLocale())}<small>{lifted.unit}</small></span></span>
        {:else if item.totalReps}
          <span class="fact"><span class="k">{t('summary.reps')}</span><span class="v ember">{item.totalReps.toLocaleString(dateLocale())}</span></span>
        {:else if item.totalSeconds}
          <span class="fact"><span class="k">{t('summary.setTime')}</span><span class="v ember">{clock(item.totalSeconds)}</span></span>
        {/if}
        <span class="fact"><span class="k">{t('workout.exercises')}</span><span class="v">{item.exerciseCount}</span></span>
      </span>
    {/if}
  </a>
  {#if nextUp}
    {@const href = editHref(nextUp.id)}
    <svelte:element this={href ? 'a' : 'div'} class="next-up" {href}>
      <span class="nu-top">
        <span class="nu-head">
          <span class="nu-eyebrow">{t('home.nextUpOn', { day: weekdayName(nextUp.weekday) })}</span>
          <strong>{dayLabel(nextUp.name)}</strong>
        </span>
        {#if href}<span class="dc-chev"><Icon name="right" size={20} /></span>{/if}
      </span>
      {#if nextPlan && nextPlan.routineDay.id === nextUp.id}
        <span class="meta">{nextPlan.routineDay.focus ? `${focusLabel(nextPlan.routineDay.focus)} · ` : ''}{sessionSummary(nextPlan.exercises)}</span>
        <MuscleCoverage muscles={muscleLoad(nextPlan.exercises)} compact />
      {/if}
    </svelte:element>
  {:else if weekDone >= weekTarget}
    <div class="next-up">
      <span class="nu-eyebrow">{t('home.weekComplete')}</span>
      <strong>{t('home.weekCount', { done: weekDone, target: weekTarget })}</strong>
    </div>
  {/if}
{/snippet}

<main>
  <header class="top">
    <p class="date">{dateLabel}</p>
    <h1>{session.user ? t('home.helloName', { name: session.user.displayName.split(' ')[0]! }) : t('home.hello')}</h1>
    {#if quote}<p class="quote">“{quote.text}”</p>{/if}
  </header>

  {#if session.user && (!session.user.addressFormChosen || coachVoice.pref === null)}
    <!-- The Coach setup waits in one line so it never pushes today's training down. -->
    <section class="coach-setup">
      <div class="coach-line">
        <span>{t('home.coachSetup')}</span>
        <button type="button" class="ghost" aria-expanded={coachOpen} aria-controls="coach-questions" onclick={() => (coachOpen = !coachOpen)}>{coachOpen ? t('common.close') : t('home.coachSetupAction')}</button>
      </div>
      {#if coachOpen}
        <div id="coach-questions" class="coach-questions" transition:slide={{ duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220, easing: cubicOut }}>
        {#if session.user && !session.user.addressFormChosen}
          <div class="ask" role="group" aria-label={t('coach.askAddress')}>
            <p><strong>{t('coach.askAddress')}</strong><span class="muted">{t('coach.askAddressHint')}</span></p>
            {#if addressError}<p class="error" role="alert">{t('settings.offline')}</p>{/if}
            <div class="ask-actions">
              <button type="button" class="seg" disabled={addressBusy !== null} aria-busy={addressBusy === 'm'} onclick={() => answerAddress('m')}>{t('coach.address.m')}</button>
              <button type="button" class="seg" disabled={addressBusy !== null} aria-busy={addressBusy === 'f'} onclick={() => answerAddress('f')}>{t('coach.address.f')}</button>
            </div>
          </div>
        {/if}
        {#if session.user && coachVoice.pref === null}
          <div class="ask" role="group" aria-label={t('coach.askVoice')}>
            <p><strong>{t('coach.askVoice')}</strong><span class="muted">{t('coach.askVoiceHint')}</span></p>
            <div class="ask-actions">
              <button type="button" class="seg" onclick={() => answerVoice(false)}>{t('coach.notNow')}</button>
              <button type="button" class="seg" onclick={() => answerVoice(true)}>{t('coach.yes')}</button>
            </div>
          </div>
        {/if}
            </div>
      {/if}
    </section>
  {/if}

  {#if stale}<p class="muted">{t('common.offline')}</p>{/if}
  {#if error}<LoadError message={error} retry={!today} />{/if}

  <!-- Tablero (DR-0037): today's training leads in the large tile; the week and its volume follow as tiles. -->
  <section class="today-tile fit" class:failed={!!error && !today} aria-label={t('common.today')}>
  <ActiveWorkoutCard oncancelled={() => location.reload()} />
  {#if !live && serverLive}
    <!-- Started on another device: this one has no local copy, but the server knows it is under way. -->
    <a class="remote-live" href={`/workout/${serverLive.id}`}>
      <span class="rl-top">{#if dayOf(serverLive.workoutDate) === localDay()}<LiveDot />{t('workout.inProgress')}{:else}{t('workout.unfinished')}{' · '}{relativeDay(dayOf(serverLive.workoutDate), localDay())}{/if}</span>
      <strong>{dayLabel(serverLive.routineDayName)}</strong>
      <span class="rl-fig extra" aria-hidden="true"><MuscleFigure primary={remoteNext?.muscleGroup ?? ''} secondary={remoteNext?.secondaryMuscles ?? []} size={84} /></span>
      {#if remote && remoteTotal}
        <span class="muted">{t('workout.setsOf', { done: remoteDone, total: remoteTotal })}{#if remoteNext}{' · '}{t('workout.nextIs', { name: exerciseName(remoteNext.exerciseName) })}{/if}</span>
        <span class="rl-bar" aria-hidden="true"><i style:width={`${(remoteDone / remoteTotal) * 100}%`}></i></span>
      {/if}
    </a>
    {@const day = dayOf(serverLive.workoutDate)}
    {#if remoteDone && day !== localDay()}
    <a class="rl-go" href={`/workout/${serverLive.id}?finish`}>{t('workout.finish')}</a>
    {:else}
    <a class="rl-go" href={remoteNext ? `/workout/${serverLive.id}/${remoteNext.exerciseId}` : `/workout/${serverLive.id}`}>
      {remoteNext ? t('workout.continueExercise', { name: exerciseName(remoteNext.exerciseName) }) : t('workout.continueNamed', { name: dayLabel(serverLive.routineDayName) })}
    </a>
    {/if}
  {/if}

  {#if !live && !serverLive}
    {#if byWeekday && planned.length > 1}
      <section class="today choices">
        <span class="label">{t('home.todayRoutine')}</span>
        <strong>{t('home.chooseRoutine')}</strong>
        <span class="muted">{t('home.chooseRoutineHint')}</span>
        <ul class="rows">
          {#each planned as w (w.routineDay.id)}
            <li class="choice">
              <div class="choice-copy">
                <strong>{dayLabel(w.routineDay.dayName)}</strong>
                <span class="muted">{focusLabel(w.routineDay.focus) || sessionSummary(w.exercises)}</span>
              </div>
              {#if w.workoutStatus === 'completed'}
                <a class="choice-action complete" href={w.existingWorkoutId ? `/workout/${w.existingWorkoutId}` : '/history'}>{t('home.doneToday')}</a>
              {:else}
                <button class="primary go" disabled={busy} onclick={() => start(w)}>
                  <Icon name="bolt" size={16} />{w.workoutStatus === 'in_progress' ? t('home.resume') : t('home.start')}
                </button>
              {/if}
            </li>
          {/each}
        </ul>
        {#if nextUp}<span class="muted">{nextLine(nextUp)}</span>{/if}
      </section>
    {:else if (byWeekday && restDay) || today?.kind === 'rest_day'}
      {@const doneRest = recent.find((r) => localDay(new Date(r.workoutDate)) === localDay() && r.status === 'completed')}
      {#if doneRest}
        <!-- Trained on a rest day: the card reports it like any finished day instead of offering to train again. -->
        {@render doneCard(`/workout/${doneRest.id}`, dayLabel(doneRest.routineDayName), doneRest)}
      {:else if byWeekday && restDay}
      <!-- A planned rest day never blocks training: plans change, the gym is still open. -->
      <section class="today">
        <span class="label">{t('common.today')}</span>
        <strong>{t('home.restDay')}</strong>
        {#if nextUp}<span class="muted">{nextLine(nextUp)}</span>{/if}
        <div class="actions">
          <span></span>
          <button type="button" class="go secondary" onclick={() => (logDay = localDay())}><Icon name="bolt" size={16} /> {t('home.trainAnyway')}</button>
        </div>
      </section>
      {:else}
      <section class="today">
        <span class="label">{t('common.today')}</span>
        <strong>{t('home.restDay')}</strong>
      </section>
      {/if}
    {:else if !scheduleReady && today?.kind === 'workout_day'}
      <!-- First load with nothing saved: the card's shape, so nothing jumps when the routine arrives. -->
      <section class="today pending" aria-busy="true" aria-label={t('common.today')}>
        <span class="bone short"></span>
        <span class="bone wide"></span>
        <span class="bone"></span>
      </section>
    {:else if (planned[0] ?? today)?.kind === 'workout_day'}
      {@const w = (planned[0] ?? today) as Extract<TodayWorkoutResponse, { kind: 'workout_day' }>}
      {#if w.workoutStatus === 'completed'}
        {@render doneCard(w.existingWorkoutId ? `/workout/${w.existingWorkoutId}` : '/history', dayLabel(w.routineDay.dayName), historyItem(w.existingWorkoutId))}
      {:else}
        <section class="today">
          <a class="edit" href={editHref(w.routineDay.id)}>
            <span class="label">{#if byWeekday}{t('home.todayRoutine')}{:else}{t('home.todayIs')}{#if w.week?.target}{' · '}{t('home.dayOf', { n: w.dayNumber, total: w.week.target })}{/if}{/if}</span>
            <strong>{dayLabel(w.routineDay.dayName)}</strong>
            <span class="meta">{w.routineDay.focus ? `${focusLabel(w.routineDay.focus)} · ` : ''}{sessionSummary(w.exercises)}</span>
            <MuscleCoverage muscles={muscleLoad(w.exercises)} compact />
          </a>
          <div class="actions">
            <button type="button" class="ghost toggle" aria-expanded={showExercises} aria-controls="today-exercises" onclick={() => (showExercises = !showExercises)}>
              {showExercises ? t('home.hideExercises') : t('home.showExercises')} <Icon name={showExercises ? 'up' : 'down'} size={16} />
            </button>
            <button class="primary go" disabled={busy} onclick={() => start(w)}><Icon name="bolt" size={16} /> {t('home.start')}</button>
          </div>
          {#if showExercises}
            <ul id="today-exercises" class="rows" transition:slide={{ duration: 240, easing: cubicOut }}>
              {#each w.exercises as ex (ex.id)}
                <li><ExerciseRow {ex} unit={w.weightUnit} onclick={() => {
                  const href = editHref(w.routineDay.id, ex.exerciseId);
                  if (href) void goto(href);
                  else void start(w, ex.exerciseId);
                }} /></li>
              {/each}
            </ul>
          {/if}
        </section>
      {/if}
    {:else if today?.kind === 'no_routine'}
      <a class="today" href="/programs">
        <span class="label">{t('home.startHere')}</span>
        <strong>{t('home.pickProgram')}</strong>
        <span class="muted">{t('home.pickProgramHint')}</span>
      </a>
    {/if}
  {/if}

  </section>

  {#if !live && !serverLive}
    <section class="free-strip" aria-label={t('home.freeSession')}>
      <div class="free-copy">
        <strong>{t('home.freeSession')}</strong>
        <span class="muted">{t('home.freeSessionHint')}</span>
      </div>
      <button type="button" class="free-go" disabled={busy} onclick={startFree}>
        <Icon name="plus" size={16} /> {t('home.freeSessionAction')}
      </button>
    </section>
  {/if}

  <div class="bento">
    <StatTile
      label={`${t('home.thisWeek')} ›`}
      value={calendarReady ? weekDone : '–'}
      unit={today ? `/${weekTarget}` : undefined}
      duration={500}
      size="lg"
      aria-haspopup="dialog"
      onclick={() => (weekOpen = true)}
    >
      <span class="bars" aria-hidden="true">
        {#each weekDays as d (d)}<i class:done={trainedDays.has(d)} class:now={d === localDay()}></i>{/each}
      </span>
    </StatTile>
    <StatTile label={t(({ kilos: 'home.weekVolume', reps: 'home.weekReps', time: 'home.weekTime' } as const)[weekVolume.by])} value={historyReady ? weekLifted.value : '–'} decimals={weekLifted.decimals} unit={historyReady ? weekLifted.unit : undefined} tone="ember" size="lg">
      {#if weekVolume.prev > 0}
        {@const pct = Math.round(((weekVolume.now - weekVolume.prev) / weekVolume.prev) * 100)}
        <span class="delta" class:up={pct >= 0}>{pct >= 0 ? '▲' : '▼'} {t('home.vsLastWeek', { n: Math.abs(pct) })}</span>
      {/if}
    </StatTile>
  </div>

  <SupplementsCard />



  {#if recent.length}
    <section class="block">
      <div class="block-head"><h2>{t('home.recent')}</h2><a href="/history">{t('common.seeAll')}</a></div>
      <ul class="recent">
        {#each recent as item (item.id)}<li><WorkoutHistoryRow {item} compact /></li>{/each}
      </ul>
    </section>
  {/if}

  {#if calendar.length}
    <section class="block chart">
      <div class="block-head"><h2>{t('home.perWeek')}</h2><a href="/progress">{t('nav.progress')}</a></div>
      <ColumnChart values={perWeek.map((w) => w.value)} labels={perWeek.map((w) => w.label)} label={t('home.perWeekLabel')} empty={t('home.perWeekEmpty')} />
    </section>
  {/if}
</main>

{#if weekOpen}
  <WeekSheet days={weekDays} trained={trainedDays} items={historyItems} target={weekTarget} onclose={() => (weekOpen = false)} onpick={(d) => { weekOpen = false; openDay(d); }} />
{/if}

{#if logDay}
  <LogDaySheet day={logDay} onclose={() => (logDay = null)} />
{/if}

<AppNav />

<style>
  .top {
    margin: 0.5rem 0 1rem;
  }
  .date {
    margin: 0;
    color: var(--muted);
    font-size: var(--t-sm);
    font-weight: 500;
  }
  .top h1 {
    margin: 0.15rem 0 0.4rem;
  }
  .quote {
    margin: 0 0 0.75rem;
    color: var(--muted);
    font-size: var(--t-sm);
    font-style: italic;
    line-height: 1.4;
  }
  .ask {
    display: grid;
    gap: 0.6rem;
    margin: 0 0 0.75rem;
    padding: 0.85rem 1rem;
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--shadow-card);
  }
  .ask p {
    display: grid;
    gap: 0.2rem;
    margin: 0;
    font-size: var(--t-sm);
  }
  .ask-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
  }
  .ask-actions button {
    width: auto;
    margin: 0;
    padding: 0 1.1rem;
  }
  .today.pending {
    min-height: 12rem;
    align-content: start;
    gap: 0.6rem;
  }
  .bone {
    display: block;
    height: 0.9rem;
    width: 55%;
    border-radius: 6px;
    background: var(--surface-hi);
    animation: breathe 1.2s var(--ease) infinite alternate;
  }
  .bone.short {
    width: 18%;
  }
  .bone.wide {
    height: 1.5rem;
    width: 40%;
  }
  @keyframes breathe {
    to {
      opacity: 0.45;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .bone {
      animation: none;
    }
  }
  .coach-setup {
    display: grid;
    gap: 0.75rem;
    margin: 0.75rem 0 0;
    padding: 0.75rem min(1rem, 5vw);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow-card);
  }
  .coach-line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    font-size: var(--t-sm);
  }
  .coach-line > span {
    flex: 1 1 7rem;
  }
  .coach-line button {
    min-height: 40px;
    padding: 0 min(0.9rem, 4.5vw);
    border-radius: 999px;
    background: var(--surface-hi);
    color: var(--text);
    font-weight: 600;
  }
  .coach-questions {
    display: grid;
    gap: 0.75rem;
  }
  .coach-questions .ask {
    margin: 0;
    padding: 0;
    background: none;
    box-shadow: none;
  }
  .coach-questions .ask-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.4rem;
  }
  .coach-questions .seg {
    min-height: 44px;
    border-radius: 999px;
    background: var(--surface-hi);
    color: var(--text);
    font-weight: 600;
  }
  .today-tile {
    min-height: 13.5rem;
    display: grid;
    gap: 0.75rem;
    margin: 0.75rem 0 0.75rem;
    padding: 1rem;
    border-radius: var(--radius-card);
    background: radial-gradient(90% 120% at 100% 0%, rgb(var(--accent-rgb) / 0.2), transparent 60%), var(--surface);
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.3);
  }
  .today-tile:empty {
    display: none;
  }
  /* The reserved height is for the routine card while it loads; a finished day is only as tall as its content. */
  /* Nothing is on its way: the error above says so. */
  .today-tile.failed:empty {
    display: none;
  }
  .today-tile:has(.done-card) {
    min-height: 0;
  }
  .done-card {
    display: grid;
    gap: 0.75rem;
    border-radius: var(--radius-md);
    color: var(--text);
    text-decoration: none;
  }
  .dc-row {
    display: flex;
    align-items: center;
    gap: 0.875rem;
  }
  .dc-check {
    display: grid;
    color: var(--accent-hi);
  }
  .dc-head,
  .nu-head {
    display: grid;
    gap: 0.2rem;
    flex: 1;
    min-width: 0;
  }
  .dc-label {
    color: var(--done-ink);
    font-size: var(--t-xs);
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .dc-head strong {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    font-size: 1.75rem;
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .dc-chev {
    display: grid;
    flex: none;
    color: var(--muted);
  }
  .dc-facts {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1.25rem;
  }
  .fact {
    display: grid;
    gap: 0.1rem;
  }
  .fact .k {
    color: var(--muted);
    font-size: var(--t-xs);
  }
  .fact .v {
    font-size: var(--t-lg);
    font-weight: 600;
    letter-spacing: -0.01em;
    font-variant-numeric: tabular-nums;
  }
  .fact .v small {
    margin-left: 0.2rem;
    color: var(--muted);
    font-size: var(--t-xs);
    font-weight: 500;
  }
  .fact .v.ember {
    color: var(--ember);
  }
  .next-up {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.3rem;
    padding-top: 0.875rem;
    border-top: 1px solid var(--line);
    color: var(--text);
    text-decoration: none;
  }
  .nu-top {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .nu-eyebrow {
    color: var(--muted);
    font-size: var(--t-xs);
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .next-up strong {
    font-size: var(--t-lg);
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .done-card:focus-visible,
  .next-up:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 4px;
  }
  .today-tile .today {
    margin: 0;
    padding: 0;
    background: none;
    box-shadow: none;
  }
  .today-tile :global(.wrap) {
    margin: 0;
  }
  .remote-live {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.4rem;
    color: var(--text);
    text-decoration: none;
  }
  .rl-top {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    color: var(--accent-hi);
    font-size: var(--t-xs);
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .remote-live strong {
    font-size: 2rem;
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.05;
  }
  .remote-live > :not(.rl-fig) {
    grid-column: 1;
  }
  @container fit (max-width: 14rem) {
    .remote-live > :not(.rl-fig) {
      grid-column: 1 / -1;
    }
  }
  .remote-live > .rl-bar {
    grid-column: 1 / -1;
  }
  .rl-fig {
    width: 105px;
    height: 131px;
    grid-column: 2;
    grid-row: 1 / 4;
    align-self: center;
    margin: -0.5rem -0.25rem -0.5rem 0;
  }
  .rl-bar {
    height: 6px;
    margin-top: 0.4rem;
    border-radius: 3px;
    background: var(--surface-hi);
    overflow: hidden;
  }
  .rl-bar i {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .rl-go {
    text-decoration: none;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 50px;
    margin-top: 0.5rem;
    /* A pill in one line; with several, corners that leave room for the words. */
    border-radius: min(999px, 26px);
    background: var(--accent);
    color: var(--accent-ink);
    font-weight: 600;
    padding: 0.5rem 1rem;
    text-align: center;
    line-height: 1.2;
  }
  .free-strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin: 0 0 0.75rem;
    padding: 0.85rem 1rem;
    border-radius: var(--radius-md);
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .free-copy {
    display: grid;
    gap: 0.15rem;
    flex: 1 1 11rem;
    min-width: 0;
  }
  .free-copy strong {
    font-size: var(--t-base);
    font-weight: 600;
  }
  .free-copy .muted {
    font-size: var(--t-xs);
  }
  .free-go {
    width: auto;
    margin: 0;
    min-height: 44px;
    padding: 0 1rem;
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--surface-hi);
    color: var(--text);
    font-size: var(--t-sm);
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .free-go:active:not(:disabled) {
    background: var(--raised);
  }
  .bento {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr));
    gap: 0.625rem;
    margin-bottom: 1rem;
  }
  .delta {
    color: var(--muted);
    font-size: var(--t-xs);
  }
  .delta.up {
    color: var(--ok);
  }
  .bars {
    display: flex;
    gap: 4px;
    margin-top: 0.25rem;
  }
  .bars i {
    flex: 1;
    height: 26px;
    border-radius: 7px;
    background: var(--surface-hi);
  }
  .bars i.done {
    background: var(--done);
    box-shadow: inset 0 0 0 1.5px var(--done-edge);
  }
  .bars i.now {
    background: var(--accent);
    box-shadow: none;
  }
  .today {
    display: grid;
    /* One column no wider than the card: the muscle carousel inside must scroll, not stretch the card. */
    grid-template-columns: minmax(0, 1fr);
    gap: 0.35rem;
    margin: 0.5rem 0 1rem;
    padding: 1rem;
    border-radius: var(--radius-card);
    background: var(--surface);
    box-shadow: var(--shadow-card);
    color: var(--text);
    text-decoration: none;
  }
  .label {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    color: var(--accent-hi);
    font-size: var(--t-sm);
    font-weight: 600;
  }
  .today .edit {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.35rem;
    color: inherit;
    text-decoration: none;
  }
  .today strong {
    font-size: var(--t-lg);
    font-weight: 600;
  }
  .today .muted,
  .meta {
    font-size: var(--t-sm);
  }
  .meta {
    font-weight: 500;
  }
  .actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-top: 0.25rem;
  }
  .toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0 0.25rem;
    font-size: var(--t-sm);
  }
  .go {
    width: auto;
    margin: 0;
    padding: 0 1.25rem;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .secondary {
    min-height: 44px;
    border-radius: 999px;
  }
  .rows {
    list-style: none;
    margin: 0.25rem 0 0;
    padding: 0;
    display: grid;
    gap: 0.1rem;
  }
  .choice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.65rem;
    padding: 0.65rem 0;
    border-bottom: 1px solid var(--line);
  }
  .choice-copy {
    display: grid;
    gap: 0.2rem;
    min-width: 0;
  }
  .choice-copy strong { font-size: var(--t-md); }
  .choice-copy .muted { font-size: var(--t-xs); }
  .choice-action {
    flex: 0 0 auto;
    font-size: var(--t-sm);
    font-weight: 600;
    text-decoration: none;
  }
  .choice-action.complete { color: var(--ok); }
  .block {
    margin-top: 1.5rem;
  }
  .block-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }
  .block-head h2 {
    margin: 0;
  }
  .block-head a {
    margin-block: -0.7rem;
    padding: 0.7rem 0 0.7rem 0.75rem;
    font-weight: 600;
    text-decoration: none;
  }
  .recent {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.5rem;
  }
</style>
