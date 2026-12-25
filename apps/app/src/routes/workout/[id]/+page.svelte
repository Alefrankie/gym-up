<script lang="ts">
  import { dayLabel } from '#lib/plan-names';
  import { tick } from 'svelte';
  import ProgressRing from '#lib/components/ProgressRing.svelte';
  import { restTimer } from '#lib/offline/rest.svelte';
  import CountUp from '#lib/components/CountUp.svelte';
  import Confetti from '#lib/components/Confetti.svelte';
  import { exerciseName } from '#lib/exercise-name';
  import Facts from '#lib/components/Facts.svelte';
  import { repsLabel, setText, targetText } from '#lib/set-text';
  import { clock } from '#lib/timed';
  import { toDisplay } from '#lib/weight';
  import FinishSheet from '#lib/components/FinishSheet.svelte';
  import { page } from '$app/state';
  import { useWorkoutView } from '#lib/offline/workout-context';
  import { estimateKcal, formatDuration, restStats, sessionSummary } from '#lib/workout-math';
  import { nudge } from '#lib/nudge.svelte';
  import SessionStats from '#lib/components/SessionStats.svelte';
  import { libraryExerciseListResponseSchema, type LibraryExerciseDto, type RoutineExerciseDto } from '@gym-up/contracts';
  import { cachedGet } from '#lib/offline/cache';
  import ExercisePicker from '#lib/components/ExercisePicker.svelte';
  import SortableRows from '#lib/components/SortableRows.svelte';
  import SwipeActions, { revealWidth } from '#lib/components/SwipeActions.svelte';
  import DropTrash, { overTrash } from '#lib/components/DropTrash.svelte';
  import FloatingNotice from '#lib/components/FloatingNotice.svelte';
  import { muscleLoad } from '#lib/muscle-load';
  import { localDay, relativeDay } from '#lib/dates';
  import { dateLocale, t } from '#lib/i18n';
  import ExerciseRow from '#lib/components/ExerciseRow.svelte';
  import ActionBar from '#lib/components/ActionBar.svelte';
  import SectionHeader from '#lib/components/SectionHeader.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import OverflowMenu from '#lib/components/OverflowMenu.svelte';
  import RestCountdown from '#lib/components/RestCountdown.svelte';
  import MuscleFigure from '#lib/components/MuscleFigure.svelte';
  import { equipment } from '#lib/labels';
  import { takeJustFinished } from '#lib/offline/workout-view.svelte';
  import { tn } from '#lib/i18n';

  const view = useWorkoutView();
  let finishing = $state(false);
  const completedRows = $derived(Object.values(view.snap?.rows ?? {}).filter((r) => r.completed));
  const id = $derived(page.params.id ?? '');
  const exercises = $derived(view.snap?.exercises ?? []);
  const done = $derived(exercises.reduce((n, e) => n + view.progress(e).done, 0));
  const total = $derived(exercises.reduce((n, e) => n + view.progress(e).total, 0));
  // The first exercise with sets left is the next step: it leads the screen and leaves the list below.
  const upNext = $derived(view.isCompleted ? null : (exercises.find((e) => { const p = view.progress(e); return p.done < p.total; }) ?? null));
  const finishedList = $derived(view.isCompleted ? [] : exercises.filter((e) => { const p = view.progress(e); return p.total > 0 && p.done >= p.total; }));
  const listed = $derived(view.isCompleted ? exercises.filter((e) => view.doneSets(e).length) : exercises.filter((e) => e !== upNext && !finishedList.includes(e)));
  // Reordering across the "next" card: a pending row dropped on the card becomes next (the old next goes first in
  // the list); the card held and dragged down below its edge swaps places with the first pending exercise.
  let leading = $state(false);
  /**
   * A new order across the card morphs in place: each exercise carries a view-transition name, so the browser glides
   * the row into the card and the card into the list instead of swapping their contents at once.
   */
  function smoothly(update: () => unknown) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduced) return void update();
    document.documentElement.dataset.reorder = '';
    const transition = document.startViewTransition(async () => {
      await update();
      await tick();
    });
    void transition.finished.finally(() => delete document.documentElement.dataset.reorder);
  }
  function makeNext(ex: RoutineExerciseDto) {
    const rest = listed.filter((e) => e !== ex);
    smoothly(() => view.reorder([...finishedList, ex, ...(upNext ? [upNext] : []), ...rest]));
  }
  // The card takes the rows' gestures too (Android notification style): flung either way it is removed, swiped
  // slowly and let go it stays open on its round buttons, held it can be dropped on the trash or moved down.
  let cardDrag = $state<{ x0: number; y0: number; dx: number; dy: number; on: boolean; swipe: boolean; lx: number; lt: number; vx: number; timer?: ReturnType<typeof setTimeout>; id: number } | null>(null);
  let cardOpenX = $state(0);
  let cardFlungX = $state(0);
  let cardTrash = $state<HTMLElement>();
  let cardOverTrash = $state(false);
  const cardX = $derived(cardFlungX || (cardDrag?.swipe ? cardDrag.dx : cardOpenX));
  const CARD_REVEAL = $derived(revealWidth(listed.length ? 3 : 2));
  $effect(() => {
    if (!cardOpenX) return;
    const away = (e: PointerEvent) => { if (!card?.contains(e.target as Node)) cardOpenX = 0; };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  });
  let cardMoved = false;
  let card = $state<HTMLElement>();
  // Once the card is held, the finger moving must drag it, not scroll the page (Svelte's own listeners are passive).
  $effect(() => {
    const el = card;
    if (!el) return;
    const block = (e: TouchEvent) => { if (cardDrag?.on || cardDrag?.swipe) e.preventDefault(); };
    el.addEventListener('touchmove', block, { passive: false });
    return () => el.removeEventListener('touchmove', block);
  });
  function cardDown(e: PointerEvent) {
    if ((e.target as Element).closest('.rest-ctl, [data-nodrag]')) return;
    const id = e.pointerId;
    const el = e.currentTarget as HTMLElement;
    cardDrag = { x0: e.clientX - cardOpenX, y0: e.clientY, dx: cardOpenX, dy: 0, on: false, swipe: false, lx: e.clientX, lt: e.timeStamp, vx: 0, id };
    cardDrag.timer = setTimeout(() => {
      if (!cardDrag || cardDrag.swipe) return;
      cardDrag.on = true;
      cardOpenX = 0;
      try { el.setPointerCapture(id); } catch { /* synthetic pointer */ }
      navigator.vibrate?.(18);
    }, 380);
  }
  function cardMove(e: PointerEvent) {
    if (!cardDrag) return;
    const dx = e.clientX - cardDrag.x0;
    const dy = e.clientY - cardDrag.y0;
    const dt = e.timeStamp - cardDrag.lt;
    if (dt > 0) cardDrag.vx = 0.6 * ((e.clientX - cardDrag.lx) / dt) + 0.4 * cardDrag.vx;
    cardDrag.lx = e.clientX;
    cardDrag.lt = e.timeStamp;
    if (!cardDrag.on && !cardDrag.swipe) {
      if (Math.hypot(dx - cardDrag.dx, dy) <= 9) return;
      clearTimeout(cardDrag.timer);
      if (Math.abs(dx - cardDrag.dx) > Math.abs(dy) * 1.2) {
        cardDrag.swipe = true;
        try { (e.currentTarget as HTMLElement).setPointerCapture(cardDrag.id); } catch { /* synthetic pointer */ }
      } else {
        cardDrag = null; // a vertical scroll
        return;
      }
    }
    e.preventDefault();
    if (cardDrag.swipe) {
      cardDrag.dx = dx;
      return;
    }
    cardDrag.dx = 0;
    cardDrag.dy = dy;
    const over = overTrash(cardTrash, e.clientX, e.clientY);
    if (over !== cardOverTrash) navigator.vibrate?.(10);
    cardOverTrash = over;
  }
  async function cardUp(e: PointerEvent) {
    if (!cardDrag) return;
    clearTimeout(cardDrag.timer);
    const { on, swipe, dx, dy, vx } = cardDrag;
    const el = e.currentTarget as HTMLElement;
    const height = el.offsetHeight;
    if (!on && !swipe) return void (cardDrag = null);
    cardMoved = true;
    setTimeout(() => (cardMoved = false), 0);
    const ex = upNext;
    if (swipe) {
      cardDrag = null;
      const flung = (Math.abs(vx) > 0.5 && Math.abs(dx) > 40 && Math.sign(vx) === Math.sign(dx)) || Math.abs(dx) > el.offsetWidth * 0.55;
      if (flung && ex) {
        cardOpenX = 0;
        cardFlungX = Math.sign(dx) * el.offsetWidth * 1.1;
        navigator.vibrate?.(14);
        await new Promise((r) => setTimeout(r, 200));
        await removeExercise(ex);
        cardFlungX = 0;
      } else {
        cardOpenX = Math.abs(dx) > 48 ? Math.sign(dx) * CARD_REVEAL : 0;
      }
      return;
    }
    if (cardOverTrash && ex) {
      cardDrag = null;
      cardOverTrash = false;
      navigator.vibrate?.(14);
      await removeExercise(ex);
      return;
    }
    cardOverTrash = false;
    if (dy > height * 0.5 && upNext && listed.length) {
      const [first, ...rest] = listed;
      const next = upNext;
      // The card leaves from where the finger dropped it: clear the drag inside the transition, not before it.
      smoothly(() => { cardDrag = null; return view.reorder([...finishedList, first!, next, ...rest]); });
    } else {
      cardDrag = null;
    }
  }

  /** "To the end": the exercise stays pending, behind every other pending one (e.g. its machine is busy). */
  function moveLast(ex: RoutineExerciseDto) {
    const pending = [...(upNext ? [upNext] : []), ...listed].filter((e) => e !== ex);
    smoothly(() => view.reorder([...finishedList, ...pending, ex]));
  }

  /** The list hides the next exercise: put it back where it was before saving a new order. */
  function reorderListed(next: RoutineExerciseDto[]) {
    if (!upNext) return view.reorder(next);
    // Done exercises keep their place at the top; the next one leads the pending order.
    return view.reorder([...finishedList, upNext, ...next]);
  }

  // Changing the exercises here changes this session only; the routine stays as it is.
  let library = $state.raw<LibraryExerciseDto[]>([]);
  let picker = $state<{ mode: 'add' } | { mode: 'replace'; target: RoutineExerciseDto } | null>(null);

  async function openPicker(p: NonNullable<typeof picker>) {
    picker = p;
    if (!library.length) {
      library = (await cachedGet('/exercises', libraryExerciseListResponseSchema, { onCached: (c) => (library = c.data.items) }).catch(() => null))?.data.items ?? library;
    }
  }

  async function pick(ex: LibraryExerciseDto) {
    const p = picker;
    picker = null;
    if (!p) return;
    if (p.mode === 'add') await view.addExercise(ex);
    else await view.replaceExercise(p.target.exerciseId, ex);
  }

  async function pickMany(selected: LibraryExerciseDto[]) {
    for (const exercise of selected) await view.addExercise(exercise);
    picker = null;
  }

  // A removal is never asked first: the island offers to undo it for a few seconds instead.
  let removed = $state<{ ex: RoutineExerciseDto; index: number } | null>(null);
  async function removeExercise(ex: RoutineExerciseDto) {
    removed = { ex, index: exercises.findIndex((e) => e.exerciseId === ex.exerciseId) };
    await view.removeExercise(ex.exerciseId);
  }
  async function undoRemove() {
    const r = removed;
    removed = null;
    if (r) smoothly(() => view.restoreExercise(r.ex, r.index));
  }

  // "29 oct 2026, 20:30 – 21:20"
  const day = $derived.by(() => {
    const snap = view.snap;
    if (!snap) return '';
    // Written down later for an earlier day: that day counts, and the clock says nothing about it.
    return new Date(snap.day ? `${snap.day}T12:00:00` : snap.startedAt).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
  });
  const range = $derived.by(() => {
    const snap = view.snap;
    if (!snap) return null;
    const start = new Date(snap.startedAt);
    if (snap.day || !snap.endedAt) return day;
    const hm = (d: Date) => d.toLocaleTimeString(dateLocale(), { hour: 'numeric', minute: '2-digit' });
    const [from, to] = [hm(start), hm(new Date(snap.endedAt))];
    return from === to ? `${day}, ${from}` : `${day}, ${from} – ${to}`;
  });

  /** The best set of each exercise done, as it reads in its row. */
  function sharedExercises() {
    return exercises.flatMap((ex) => {
      const sets = Object.entries(view.snap?.rows ?? {}).filter(([k, r]) => k.startsWith(`${ex.exerciseId}:`) && r.completed).map(([, r]) => r);
      if (!sets.length) return [];
      const working = sets.filter((r) => r.type !== 'warmup');
      const best = [...(working.length ? working : sets)].sort((a, b) => b.weight - a.weight || (b.seconds ?? b.reps) - (a.seconds ?? a.reps))[0]!;
      return [{ name: exerciseName(ex.exerciseName), detail: `${tn('sets.count', sets.length)} · ${setText(best.weight, view.unit, best.reps, best.seconds)}`, muscleGroup: ex.muscleGroup, secondaryMuscles: ex.secondaryMuscles, targetSets: sets.length }];
    });
  }

  /** The summary as a picture, or null when this phone cannot share one. */
  async function sharePicture(secs: number): Promise<File | null> {
    if (!navigator.canShare?.({ files: [new File([], 'gym-up.png', { type: 'image/png' })] })) return null;
    try {
      const { drawShareCard } = await import('#lib/share-card');
      const done = sharedExercises();
      const timed = !view.volume && !view.totalReps && view.totalSeconds;
      const lifted = view.volume > 0 || !view.totalReps;
      const blob = await drawShareCard({
        label: t('workout.completed'),
        name: dayLabel(view.snap?.dayName ?? t('workout.title')),
        date: day,
        total: timed
          ? { label: t('summary.setTime'), value: clock(view.totalSeconds), unit: '' }
          : lifted
            ? { label: t('summary.volume'), value: view.volume.toLocaleString(dateLocale()), unit: view.unit }
            : { label: t('summary.reps'), value: view.totalReps.toLocaleString(dateLocale()), unit: '' },
        stats: [
          ...(secs ? [{ label: t('finish.duration'), value: formatDuration(secs) }] : []),
          { label: t('finish.sets'), value: String(completedRows.length) },
          ...(secs ? [{ label: t('summary.energy'), value: `${estimateKcal(secs)} kcal` }] : []),
          ...(view.records ? [{ label: t('summary.records'), value: String(view.records) }] : []),
        ],
        muscles: muscleLoad(done, 20),
        exercises: done,
      });
      return new File([blob], 'gym-up.png', { type: 'image/png' });
    } catch {
      return null; // The text still goes.
    }
  }

  let sharing = false;
  async function share() {
    if (sharing) return;
    sharing = true;
    const secs = (view.finishedSeconds ?? 0) < 60 ? 0 : view.finishedSeconds!;
    // Logged for a past day, or closed at once: no time to boast about, so neither "0:00:00" nor "0 kcal".
    const text = t(secs ? 'summary.shareText' : 'summary.shareTextNoTime', {
      name: dayLabel(view.snap?.dayName ?? ''),
      time: formatDuration(secs),
      total: !view.volume && !view.totalReps && view.totalSeconds ? clock(view.totalSeconds) : view.volume > 0 || !view.totalReps ? `${view.volume.toLocaleString(dateLocale())} ${view.unit}` : repsLabel(view.totalReps),
      sets: completedRows.length,
      kcal: estimateKcal(secs),
    });
    try {
      const picture = await sharePicture(secs);
      if (picture) await navigator.share({ files: [picture], text });
      else if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        nudge.show(t('summary.copied'), undefined, 'confirmation');
      }
    } catch {
      /* closed the share sheet */
    } finally {
      sharing = false;
    }
  }

  // Celebrate once, right after finishing: not when an old workout is opened from History.
  let celebrate = $state(false);
  $effect(() => {
    if (view.isCompleted && takeJustFinished(id)) celebrate = true;
  });

  // Asked inside the ⋯ sheet itself (OverflowMenu `confirm`), so no second dialog opens on top.
  async function cancel() {
    await view.cancel();
  }
  // The ⋯ sheet's context header: the routine, its sets and the minutes so far (while the clock runs).
  const name = $derived(dayLabel(view.snap?.dayName ?? t('workout.title')));
  const minutes = $derived(view.elapsed && view.snap ? Math.floor((view.now - view.snap.startedAt) / 60000) : null);
</script>

<header class="bar">
  <a class="round" href="/dashboard" aria-label={t('workout.backHome')}><Icon name="left" size={20} /></a>
  {#if view.isCompleted}
    <OverflowMenu items={[{ label: t('workout.edit'), icon: 'edit', onselect: () => view.reopen() }, { label: t('summary.share'), icon: 'share', onselect: share }]} />
  {:else if !view.snap?.editing}
    <OverflowMenu
      context={{ title: name, done, total, detail: [t('workout.setsOf', { done, total }), minutes !== null ? t('workout.minutes', { n: minutes }) : null].filter(Boolean).join(' · ') }}
      items={[{ label: t('workout.cancel'), icon: 'trash', danger: true, disabled: view.cancelling || view.finishing, confirm: { title: t('workout.cancelTitle', { name }), message: t('workout.cancelLoses'), confirmLabel: t('common.discardWorkout') }, onselect: cancel }]}
    />
  {/if}
</header>

{#if view.isCompleted}
  {#if celebrate}<Confetti />{/if}
  <!-- DR-0037 summary hero: the finished session as the large tile; the time is a white numeral. -->
  <section class="hero">
    <span class="done-lab"><Icon name="check" size={14} />{t('workout.completed')}</span>
    <h1>{dayLabel(view.snap?.dayName ?? t('workout.title'))}</h1>
    {#if view.finishedSeconds}<p class="clock">{formatDuration(view.finishedSeconds)}</p>{/if}
    {#if range}<p class="muted when">{range}</p>{/if}
  </section>
  <SessionStats
    sets={completedRows.length}
    volume={view.volume}
    reps={view.totalReps}
    timed={view.totalSeconds}
    unit={view.unit}
    kcal={view.finishedSeconds ? estimateKcal(view.finishedSeconds) : null}
    records={view.records}
    rest={restStats(completedRows.map((r) => r.doneAt))}
  />
{:else}
<section class="head">
  <div class="status">
    {#if view.isCompleted}
      <span class="done-label"><Icon name="check" size={14} /> {t('workout.completed')}</span>
    {:else}
      <span class="live"><span class="dot"></span>{t('workout.inProgress')}</span>
    {/if}
    {#if view.snap?.day}<span class="time"><Icon name="history" size={14} />{relativeDay(view.snap.day, localDay())}</span>{/if}
    {#if view.elapsed}<span class="time" role="timer" aria-label={t('workout.elapsed')}><Icon name="timer" size={14} />{view.elapsed}</span>{/if}
  </div>
  <h1>{dayLabel(view.snap?.dayName ?? t('workout.title'))}</h1>
  {#if exercises.length}<p class="meta">{sessionSummary(exercises)}</p>{/if}
</section>

{#if upNext}
  {@const p = view.progress(upNext)}
  <!-- Variant "Anillo" (DR-0037): the day's progress as a ring beside the next exercise; the whole card opens it. -->
  {@const next = upNext}
  <div class="card-slot">
  {#if cardX !== 0 && !cardFlungX}
    <SwipeActions
      side={cardX < 0 ? 'right' : 'left'}
      onreplace={() => { cardOpenX = 0; openPicker({ mode: 'replace', target: next }); }}
      onlast={listed.length ? () => { cardOpenX = 0; moveLast(next); } : undefined}
      onremove={() => { cardOpenX = 0; void removeExercise(next); }}
    />
  {/if}
  <section
    bind:this={card}
    style:view-transition-name={`ex-${upNext.exerciseId}`}
    class="upnext"
    class:leading
    class:lifted={cardDrag?.on}
    class:swiping={!!cardDrag?.swipe}
    class:flung={!!cardFlungX}
    style:translate={cardDrag?.on ? `0 ${cardDrag.dy}px` : cardX ? `${cardX}px 0` : undefined}
    aria-labelledby="upnext-label"
    onpointerdown={cardDown}
    onpointermove={cardMove}
    onpointerup={cardUp}
    onpointercancel={() => (cardDrag = null)}
    onclickcapture={(e) => { if (cardMoved) { e.preventDefault(); e.stopPropagation(); } }}
    oncontextmenu={(e) => e.preventDefault()}
  >
    {#if restTimer.seconds > 0}
      <!-- Resting: the same ring counts the rest down instead of a separate card. -->
      <ProgressRing value={restTimer.progress} resting role="timer" aria-label={`${t('workout.rest')} ${restTimer.label}`}>
        <b class="ring-num">{restTimer.label}</b><small class="ring-cap">{t('workout.rest')}</small>
      </ProgressRing>
    {:else}
    <ProgressRing value={total ? done / total : 0} role="progressbar" aria-label={t('workout.setsDone', { done, total })} aria-valuenow={done} aria-valuemin={0} aria-valuemax={total}>
      <b class="ring-num"><CountUp value={done} /></b><small class="ring-cap">{t('workout.ofSets', { total })}</small>
    </ProgressRing>
    {/if}
    <span class="upnext-text">
      <span id="upnext-label" class="label">{t('workout.upNext')}</span>
      <strong>{exerciseName(upNext.exerciseName)}</strong>
      <span class="muted"><Facts of={[tn('sets.count', upNext.targetSets), targetText(upNext), p.done > 0 && t('workout.setsDone', { done: p.done, total: p.total })]} /></span>
      {#if upNext.last}<span class="muted">{t('workout.lastTime', { set: setText(toDisplay(upNext.last.weight, view.unit), view.unit, upNext.last.reps, upNext.last.seconds) })}</span>{/if}
    </span>
    {#if restTimer.seconds > 0}
      <div class="rest-ctl">
        <button type="button" onclick={() => restTimer.adjust(-15)} aria-label="-15 s">−15</button>
        <button type="button" onclick={() => restTimer.adjust(15)} aria-label="+15 s">+15</button>
        <button type="button" onclick={() => restTimer.skip()}>{t('workout.skip')}</button>
      </div>
    {/if}
    <a class="hit" href={`/workout/${id}/${upNext.exerciseId}`} aria-label={p.done > 0 ? t('workout.continueExercise', { name: exerciseName(upNext.exerciseName) }) : t('workout.startExercise', { name: exerciseName(upNext.exerciseName) })}></a>
  </section>
  </div>
  {#if cardDrag?.on}<DropTrash bind:el={cardTrash} over={cardOverTrash} />{/if}
{/if}
{/if}

<SectionHeader title={view.isCompleted ? t('workout.exercises') : t('workout.pending', { n: listed.length })}>
  {#snippet action()}
    {#if !view.isCompleted}
      <button type="button" class="text-action" onclick={() => openPicker({ mode: 'add' })}><Icon name="plus" size={16} /> {t('workout.addShort')}</button>
    {/if}
  {/snippet}
</SectionHeader>
<SortableRows
  grouped={view.isCompleted}
  items={listed}
  key={(ex) => ex.exerciseId}
  disabled={view.isCompleted}
  onreorder={reorderListed}
  onlead={view.isCompleted ? undefined : makeNext}
  bind:leading
  onremove={view.isCompleted ? undefined : removeExercise}
  onreplace={view.isCompleted ? undefined : (ex) => openPicker({ mode: 'replace', target: ex })}
  onlast={view.isCompleted ? undefined : moveLast}
  label={(ex) => exerciseName(ex.exerciseName)}
>
  {#snippet row(ex, _i, menu)}
    <div class="vt" style:view-transition-name={view.isCompleted ? undefined : `ex-${ex.exerciseId}`}><ExerciseRow onmenu={menu} {ex} unit={view.unit} href={`/workout/${id}/${ex.exerciseId}`} progress={view.isCompleted ? undefined : view.progress(ex)} sets={view.isCompleted ? view.doneSets(ex) : undefined} lines={view.isCompleted} compact={!view.isCompleted} inset={view.isCompleted} /></div>
  {/snippet}
</SortableRows>
{#if !view.isCompleted}
  {#if finishedList.length}
    <SectionHeader title={t('workout.doneCount', { n: finishedList.length })} />
    <div class="done-list">
      {#each finishedList as ex (ex.exerciseId)}
        <ExerciseRow {ex} unit={view.unit} href={`/workout/${id}/${ex.exerciseId}`} progress={view.progress(ex)} compact />
      {/each}
    </div>
  {/if}
  <!-- Finishing is the last step of the list, not a bar competing with the next exercise. -->
  <button type="button" class="finish-row" disabled={view.finishing || !view.anyCompleted} onclick={() => (finishing = true)}>
    <Icon name="check" size={18} />
    <span class="finish-label">{view.finishing ? t('workout.finishing') : view.snap?.editing ? t('finish.save') : t('workout.finish')}</span>
    <span class="chev" aria-hidden="true"><Icon name="right" size={18} /></span>
  </button>
{/if}

{#if picker}
  <ExercisePicker
    exercises={library}
    title={picker.mode === 'replace' ? t('routine.replace', { name: exerciseName(picker.target.exerciseName) }) : t('workout.addExercise')}
    onpick={pick}
    onadd={pickMany}
    allowMultiple={picker.mode === 'add'}
    onclose={() => (picker = null)}
  />
{/if}

{#if view.isCompleted}
  <ActionBar label={t('summary.share')} icon="share" onclick={share} />
{/if}

{#if finishing}<FinishSheet {view} onclose={() => (finishing = false)} />{/if}

{#if removed}
  {#key removed}
    <FloatingNotice
      placement="bottom"
      ms={5000}
      autoDismiss
      icon="trash"
      message={t('programs.removed', { name: exerciseName(removed.ex.exerciseName) })}
      actions={[{ label: t('common.undo'), onclick: undoRemove }]}
      ondismiss={() => (removed = null)}
    />
  {/key}
{/if}

<style>
  .hero {
    display: grid;
    gap: 0.3rem;
    margin: 0.5rem 0 0.25rem;
    padding: 1rem;
    border-radius: var(--radius-card);
    background: radial-gradient(90% 120% at 100% 0%, rgb(var(--accent-rgb) / 0.2), transparent 60%), var(--surface);
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.3);
  }
  .hero h1 {
    margin: 0;
    font-size: 1.75rem;
    letter-spacing: -0.02em;
    line-height: 1.1;
  }
  .done-lab {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--accent-hi);
    font-size: var(--t-xs);
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .clock {
    margin: 0;
    /* Seven digits stay inside the tile with large text on a narrow phone. */
    font-size: min(3.25rem, 20vw);
    font-weight: 600;
    letter-spacing: -0.03em;
    line-height: 1;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }
  .when {
    margin: 0.2rem 0 0;
    font-size: var(--t-sm);
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 0.25rem 0 0.5rem;
  }
  .round {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: var(--surface);
    box-shadow: var(--shadow-card);
    color: var(--text);
  }
  .head {
    display: grid;
    gap: 0.35rem;
    margin-bottom: 0.5rem;
  }
  .status {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    font-size: var(--t-sm);
    font-weight: 600;
  }
  .live {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    color: var(--accent-hi);
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent);
    animation: pulse 1.6s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.35;
    }
  }
  .done-label {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    color: var(--ok);
  }
  .time {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    font-variant-numeric: tabular-nums;
  }
  h1 {
    margin: 0;
  }
  .meta {
    margin: 0;
    font-size: var(--t-sm);
    font-weight: 500;
  }
  .card-slot {
    position: relative;
    margin: 0.75rem 0 1.25rem;
  }
  .upnext.swiping {
    transition: none;
  }
  .upnext.flung {
    opacity: 0;
    transition: translate 200ms var(--ease), opacity 200ms var(--ease);
  }
  /* Ring beside the text; with very large text it goes above it. */
  .upnext {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.9rem 1rem;
    padding: 1rem;
    border-radius: var(--radius-card);
    background: radial-gradient(90% 120% at 100% 0%, rgb(var(--accent-rgb) / 0.2), transparent 60%), var(--surface);
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.3);
  }
  .upnext {
    position: relative;
    touch-action: pan-y;
    transition: transform 160ms var(--ease), box-shadow 160ms var(--ease), translate 280ms var(--ease);
  }
  /* A row dragged over the card will take its place; the card held to move down lifts. */
  .upnext.leading {
    box-shadow: inset 0 0 0 2px var(--accent), var(--shadow-pop);
    transform: scale(0.98);
  }
  /* Reordering across the card: only the moved exercises glide; the rest of the screen stays still. */
  :global(html[data-reorder]::view-transition-old(root)),
  :global(html[data-reorder]::view-transition-new(root)) {
    animation: none;
  }
  :global(html[data-reorder]::view-transition-group(*)) {
    animation-duration: 340ms;
    animation-timing-function: cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .hit {
    -webkit-touch-callout: none;
    -webkit-user-drag: none;
    user-select: none;
  }
  .upnext.lifted {
    z-index: 2;
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.5), var(--shadow-pop);
    transition: box-shadow 160ms var(--ease);
  }
  .upnext:has(.hit:active) {
    transform: scale(0.985);
  }
  /* The link covers the card; the rest buttons sit above it. */
  .hit {
    position: absolute;
    inset: 0;
    border-radius: inherit;
  }
  .rest-ctl {
    position: relative;
    z-index: 1;
  }
  .rest-ctl {
    flex: 1 0 100%;
    display: flex;
    gap: 0.4rem;
  }
  .rest-ctl button {
    flex: 1;
    min-height: 40px;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.07);
    box-shadow: none;
    color: var(--text);
    font-size: var(--t-sm);
    font-weight: 500;
  }
  .ring-num {
    font-size: 1.875rem;
    font-weight: 600;
    letter-spacing: -0.03em;
    line-height: 1;
  }
  .ring-cap {
    color: var(--muted);
    /* Above 125 % text it grows more slowly than the ring, so it stays inside the arc. */
    font-size: min(var(--t-xs), 0.5rem + 5px);
  }
  .done-list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  .finish-row {
    display: flex;
    align-items: center;
    gap: min(0.75rem, 3vw);
    width: 100%;
    min-height: 56px;
    margin: 1.25rem 0 1rem;
    padding: 0 min(1rem, 5vw);
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line);
    color: var(--text);
    font-weight: 500;
    text-align: left;
  }
  /* Only the label grows; the check and the chevron keep their size at the edges. */
  .finish-label {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  .finish-row:disabled {
    opacity: 0.5;
  }
  .label {
    color: var(--accent-hi);
    font-size: var(--t-xs);
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  .upnext-text {
    flex: 1 1 5.5rem;
    display: grid;
    gap: 0.15rem;
    min-width: 0;
    font-size: var(--t-sm);
  }
  .upnext-text strong {
    font-size: var(--t-lg);
    line-height: 1.2;
  }
  .hit:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
</style>
