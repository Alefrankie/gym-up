<script lang="ts">
  import BackLink from '#lib/components/BackLink.svelte';
  import ExerciseHero from '#lib/components/ExerciseHero.svelte';
  import RecentSessions from '#lib/components/RecentSessions.svelte';
  import { askConfirm } from '#lib/confirm.svelte';
  import { tick, untrack } from 'svelte';
  import { exerciseName } from '#lib/exercise-name';
  import { distanceUnit, distanceValue, parseDistance } from '#lib/distance';
  import { clock, isTimed, parseClock } from '#lib/timed';
  import { setText } from '#lib/set-text';
  import { parseWeight, toDisplay, weightText } from '#lib/weight';
  import FinishSheet from '#lib/components/FinishSheet.svelte';
  import WorkoutVoiceAssistant from '#lib/components/WorkoutVoiceAssistant.svelte';
  import WorkoutExercisePicker from '#lib/components/WorkoutExercisePicker.svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { equipment, muscle } from '#lib/labels';
  import { setClock } from '#lib/offline/set-clock.svelte';
  import TimerLine from '#lib/components/TimerLine.svelte';
  import { REST_SECONDS, restTimer } from '#lib/offline/rest.svelte';
  import { useWorkoutView } from '#lib/offline/workout-context';
  import { MAX_DROPS } from '#lib/offline/workout-view.svelte';
  import { PROGRAM_LIMITS, type SetType } from '@gym-up/contracts';
  import { t, tn } from '#lib/i18n';
  import { understandsVoice } from '#lib/voice-assistant';
  import Icon from '#lib/components/Icon.svelte';
  import SetTypeBadge from '#lib/components/SetTypeBadge.svelte';
  import Dropdown from '#lib/components/Dropdown.svelte';
  import { SET_TYPES, setTypeOf } from '#lib/set-types';
  import PlateLine from '#lib/components/PlateLine.svelte';
  import SetRows, { type SetRowItem } from '#lib/components/SetRows.svelte';
  import Sheet from '#lib/components/Sheet.svelte';
  import ActionBar from '#lib/components/ActionBar.svelte';
  import SectionHeader from '#lib/components/SectionHeader.svelte';
  import { loadExerciseNote, saveExerciseNote } from '#lib/exercise-notes';

  const view = useWorkoutView();

  /** Changes a set's kind from its number's menu; leaving a drop set deletes its drops, so that asks first. */
  async function retype(n: number, type: SetType) {
    if (!ex) return;
    const drops = view.row(ex.exerciseId, n)?.drops?.length ?? 0;
    if (type !== 'drop' && drops > 0 && !(await askConfirm({ message: t('workout.retypeDropsConfirm', { count: drops }), confirmLabel: t('common.remove') }))) return;
    await view.retype(ex.exerciseId, n, type);
  }
  let finishing = $state(false);
  let replacing = $state(false);
  let speaking = $state(false);
  const id = $derived(page.params.id ?? '');
  const exercises = $derived(view.snap?.exercises ?? []);
  const index = $derived(exercises.findIndex((e) => e.exerciseId === page.params.exercise));
  const ex = $derived(index >= 0 ? exercises[index]! : null);
  /** The rest timer sits under the set just ticked off. */
  const lastDone = $derived(ex ? Math.max(0, ...view.setNumbers(ex).filter((n) => view.row(ex.exerciseId, n)?.completed)) : 0);
  $effect(() => {
    const exerciseId = ex?.exerciseId;
    if (exerciseId) untrack(() => void view.loadExerciseHistory(exerciseId));
  });

  // Private per-user pinned note for this exercise (seat height, grip, pulley); cached & synced offline.
  let pinnedNote = $state<string | null>(null);
  let noteOpen = $state(false);
  let noteDraft = $state('');
  let noteSaving = $state(false);
  $effect(() => {
    const exerciseId = ex?.exerciseId;
    pinnedNote = null;
    if (!exerciseId) return;
    let alive = true;
    void loadExerciseNote(exerciseId, (cached) => {
      if (alive) pinnedNote = cached;
    })
      .then((fresh) => {
        if (alive) pinnedNote = fresh;
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  });
  function openNoteSheet() {
    noteDraft = pinnedNote ?? '';
    noteOpen = true;
  }
  async function commitNote(raw: string) {
    if (!ex || noteSaving) return;
    noteSaving = true;
    try {
      pinnedNote = await saveExerciseNote(ex.exerciseId, raw);
      noteOpen = false;
    } finally {
      noteSaving = false;
    }
  }
  const isLast = $derived(index === exercises.length - 1);
  const exerciseDone = $derived(!!ex && view.setNumbers(ex).every((n) => view.row(ex.exerciseId, n)?.completed));
  /** Last exercise with every set done: nothing follows, so there is no rest to count. */
  const finalDone = $derived(isLast && exerciseDone);
  $effect(() => {
    if (finalDone && restTimer.seconds > 0) restTimer.skip();
  });
  const active = $derived(ex ? view.activeSet(ex) : null);
  /** What is due to go up today, said and done in one tap: the weight, or the reps or time where there is none. */
  const offer = $derived.by(() => {
    if (!ex) return null;
    const kg = (n: number) => ({ weight: `${weightText(n)} ${view.unit}` });
    const up = view.stepUp(ex);
    if (up) return { why: t(up.mastered ? 'workout.stepUp' : 'workout.stepUpLast', kg(up.from)), go: t('workout.stepUpGo', kg(up.to)), done: t('workout.stepUpDone', kg(up.to)), take: () => view.takeStepUp(ex) };
    const more = view.goFurther(ex);
    if (!more) return null;
    const go = more.by === 'reps' ? t('workout.oneMoreRep') : t('workout.moreSeconds', { n: more.add });
    return { why: t('workout.stepUpAll'), go, done: t('workout.furtherDone', { more: go }), take: () => view.takeFurther(ex) };
  });
  let table = $state<HTMLElement>();
  /** Told to screen readers: the button leaves with the offer. */
  let stepped = $state<{ exerciseId: string; text: string } | null>(null);
  async function takeOffer() {
    if (!ex || !offer) return;
    stepped = { exerciseId: ex.exerciseId, text: offer.done };
    await offer.take();
    await tick();
    // The keyboard goes on from the next set, not from the top of the page.
    table?.querySelector<HTMLElement>('button[aria-pressed="false"]')?.focus({ preventScroll: true });
  }
  /** The sets as rows of the shared set table; a set whose data has not arrived keeps its place, empty. */
  const setRows = $derived.by((): SetRowItem[] => {
    if (!ex) return [];
    return view.setNumbers(ex).map((n) => {
      const r = view.row(ex.exerciseId, n);
      if (!r) return { id: `${n}`, n, cellN: n, type: 'normal', reps: '', weight: '', hidden: true };
      return {
        id: r.id ?? `${n}`,
        n,
        cellN: n,
        type: r.type,
        mark: setTypeOf(r.type).short || view.displaySetNumber(ex, n),
        reps: r.seconds === undefined ? r.reps : clock(r.seconds),
        repsRight: r.repsRight ?? undefined,
        weight: cardio ? (r.distanceM === undefined ? '' : distanceValue(r.distanceM, view.unit)) : r.weight,
        done: r.completed,
        active: active === n,
        drops: r.drops,
      };
    });
  });
  // Bodyweight exercises load the body, not the bar: the number in the box is the added weight only.
  const bodyweight = $derived(!!ex && view.isBodyweight(ex));
  const bodyWeight = $derived(ex ? view.bodyWeight(ex) : null);
  // Unilateral exercises (DR-0040): one reps box per side only when asked, or when a set already differs.
  const unilateral = $derived(!!ex && view.isUnilateral(ex.exerciseId));
  const timed = $derived(isTimed(ex?.type));
  const cardio = $derived(ex?.type === 'distance_duration');
  const anySplit = $derived(setRows.some((r) => r.repsRight !== undefined));
  let splitAsked = $state(false);
  const split = $derived(unilateral && !timed && (splitAsked || anySplit));
  const weightHead = $derived(bodyweight ? `${t('workout.addedWeight')} (${view.unit})` : `${t('workout.weightCol')} (${view.unit})`);
  const heads = $derived<[string, string, string]>([
    t('workout.set'),
    timed ? t('workout.time') : !unilateral ? t('workout.reps') : split ? t('workout.repsLeftRight') : t('workout.repsPerSide'),
    cardio ? `${t('workout.distance')} (${distanceUnit(view.unit)})` : weightHead,
  ]);
  /** Same rules for either side's box: 1..100 on the left (the set itself), 0..100 on the right (a side may fail). */
  function sideReps(n: number, side: 'left' | 'right', input: HTMLInputElement, phase: 'input' | 'blur' | 'change') {
    const r = ex ? view.row(ex.exerciseId, n) : undefined;
    if (!ex || !r) return;
    const current = side === 'left' ? r.reps : (r.repsRight ?? r.reps);
    const value = Number(input.value);
    const valid = Number.isInteger(value) && value >= (side === 'left' ? 1 : 0) && value <= 100;
    if (phase === 'input') r.awaitingHistory = false;
    else if (phase === 'blur') {
      if (!valid) input.value = String(current);
    } else if (valid && value !== current) void view.setSideReps(ex.exerciseId, n, side, value);
  }

  /** The weight to load now on a bar: the set to do next. Zero (nothing typed yet) has no plates to show. */
  const barWeight = $derived(ex?.equipment === 'barbell' && !view.isCompleted && active !== null ? (view.row(ex.exerciseId, active)?.weight ?? 0) : 0);

  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  /** Stops the set's stopwatch: what was held is its time, and the set is done. */
  function stopClock(n: number) {
    const r = ex ? view.row(ex.exerciseId, n) : undefined;
    if (!ex || !r) return;
    r.seconds = setClock.stop();
    navigator.vibrate?.(18);
    void view.commit(ex.exerciseId, n, true);
  }

  async function removeSet(n: number) {
    if (!ex) return;
    const r = view.row(ex.exerciseId, n);
    if (!r?.completed || await askConfirm({ message: t('workout.removeSetConfirm', { n }), confirmLabel: t('common.remove') })) {
      if (r?.id && setClock.row === r.id) setClock.cancel();
      void view.removeSet(ex, n);
    }
  }

  // The kind of set is chosen when the set is added; tapping a set's number marks it done.
  let adding = $state(false);
  let addButton = $state<HTMLButtonElement>();
  const addOptions = $derived(SET_TYPES.map((o) => ({ value: o.value, label: o.label, sub: o.hint })));

  async function addSet(type: SetType) {
    adding = false;
    if (!ex) return;
    await view.addSet(ex, type);
  }

  function go(delta: number) {
    const next = exercises[index + delta];
    if (next) void goto(`/workout/${id}/${next.exerciseId}`, { replaceState: true });
    else void goto(`/workout/${id}`);
  }
</script>



{#if !ex}
  <p class="muted">{t('workout.notInWorkout')}</p>
  <BackLink href={`/workout/${id}`} label={t('workout.backToRoutine')} />
{:else}
  <!-- Variant 3 (DR-0037): the figure is the header's background; text in front, technique at hand. No back button: the system back gesture returns to the routine. -->
  <ExerciseHero
    exerciseId={ex.exerciseId}
    catalogName={ex.exerciseName}
    equipmentSlug={ex.equipment}
    name={exerciseName(ex.exerciseName)}
    primary={ex.muscleGroup}
    secondary={ex.secondaryMuscles ?? []}
    step={t('workout.exerciseOf', { n: index + 1, total: exercises.length })}
    onreplace={view.isCompleted || exerciseDone ? undefined : () => (replacing = true)}
    top={[muscle(ex.muscleGroup), ex.equipment ? equipment(ex.equipment) : null].filter(Boolean).join(' · ')}
  >
    {#snippet bottom()}{ex!.restSeconds === 0 ? t('workout.noRest') : t('workout.restFor', { time: mmss(ex!.restSeconds ?? REST_SECONDS) })}{#if ex!.last?.record}{' · '}{t('workout.record')} <b>{setText(toDisplay(ex!.last.record.weight, view.unit), view.unit, ex!.last.record.reps, ex!.last.record.seconds, ex!.last.record.distanceM)}</b>{:else if !ex!.last && !view.isCompleted}{' · '}{t('workout.firstTime')}{/if}{/snippet}
    {#if bodyweight && !bodyWeight}<a class="hlink" href="/settings">{t('workout.bodyWeightUnset')}</a>{/if}
  </ExerciseHero>

  {#if pinnedNote}
    <button type="button" class="note-pill" onclick={openNoteSheet}>
      <span class="note-copy">
        <span class="note-k">{t('workout.noteTitle')}</span>
        <span class="note-v">{pinnedNote}</span>
      </span>
      <span class="note-edit">{t('workout.noteEdit')}</span>
    </button>
  {:else if !view.isCompleted}
    <button type="button" class="note-add" onclick={openNoteSheet}>
      <Icon name="edit" size={16} /> {t('workout.noteAdd')}
    </button>
  {/if}


  <SectionHeader title={t('workout.sets')}>
    {#snippet action()}
      {#if unilateral && !timed && !view.isCompleted}
        <button
          type="button"
          class="text-action"
          aria-pressed={split}
          disabled={anySplit}
          title={anySplit ? t('workout.splitSidesLocked') : undefined}
          onclick={() => (splitAsked = !splitAsked)}>{t('workout.splitSides')}</button>
      {/if}
      {#if !view.isCompleted}
        <button bind:this={addButton} type="button" class="text-action" disabled={(view.setNumbers(ex).at(-1) ?? 0) >= PROGRAM_LIMITS.maxSets} aria-haspopup="listbox" aria-expanded={adding} onclick={() => (adding = !adding)}><Icon name="plus" size={16} /> {t('workout.addShort')}</button>
        {#if adding && addButton}
          <Dropdown anchor={addButton} options={addOptions} ariaLabel={t('workout.addShort')} onpick={(type) => void addSet(type)} onclose={() => (adding = false)}>
            {#snippet lead(o)}<SetTypeBadge type={o.value} n={view.setNumbers(ex!).length + 1} size="md" />{/snippet}
          </Dropdown>
        {/if}
      {/if}
    {/snippet}
  </SectionHeader>
  {#if offer}
    <div class="stepup">
      <p>{offer.why}</p>
      <button type="button" onclick={() => void takeOffer()}><Icon name="up" size={16} /> {offer.go}</button>
    </div>
  {/if}
  <p class="sr-only" role="status">{#if stepped?.exerciseId === ex.exerciseId}{stepped.text}{/if}</p>
  <div bind:this={table}>
  <SetRows
    mode="log"
    rows={setRows}
    unit={view.unit}
    {heads}
    disabled={view.isCompleted}
    {bodyweight}
    {split}
    {timed}
    distance={cardio ? distanceUnit(view.unit) : undefined}
    onrepsright={({ n }, input, phase) => sideReps(n, 'right', input, phase)}
    restAfter={!finalDone && view.setNumbers(ex).some((m) => !view.row(ex.exerciseId, m)?.completed) ? lastDone : null}
    maxDrops={timed ? 0 : MAX_DROPS}
    onactivate={({ n }) => {
      const r = view.row(ex.exerciseId, n);
      if (!r) return;
      // Ticking the set being timed stops its clock.
      if (r.id && setClock.row === r.id) return stopClock(n);
      if (!r.completed) navigator.vibrate?.(18);
      view.commit(ex.exerciseId, n, !r.completed);
    }}
    onretype={({ n }, type) => void retype(n, type)}
    onreps={({ n }, input, phase) => {
      if (split) return sideReps(n, 'left', input, phase);
      const r = view.row(ex.exerciseId, n);
      if (!r) return;
      if (r.seconds !== undefined) {
        const seconds = parseClock(input.value, ex.type);
        if (phase === 'input') {
          r.awaitingHistory = false;
          return;
        }
        // The box shows how it was read: "130" becomes 1:30; anything else goes back to the last good time.
        if (seconds === null || seconds === r.seconds) input.value = clock(r.seconds);
        else {
          r.seconds = seconds;
          view.edited(ex.exerciseId, n);
        }
        return;
      }
      const value = Number(input.value);
      const valid = Number.isInteger(value) && value >= 1 && value <= 100;
      if (phase === 'input') {
        r.awaitingHistory = false;
        if (input.value !== '' && valid) r.reps = value;
      } else if (phase === 'blur') {
        if (!valid) input.value = String(r.reps);
      } else view.edited(ex.exerciseId, n);
    }}
    onweight={({ n }, input, phase) => {
      const r = view.row(ex.exerciseId, n);
      if (!r) return;
      if (phase === 'input') r.awaitingHistory = false;
      if (phase !== 'change') return;
      if (cardio) {
        const metres = parseDistance(input.value, view.unit);
        // The box shows how it was read: "2000" becomes 2 km; what is no distance goes back to the last good one.
        if (metres !== undefined && (metres ?? undefined) !== r.distanceM) {
          r.distanceM = metres ?? undefined;
          view.edited(ex.exerciseId, n);
        }
        input.value = r.distanceM === undefined ? '' : distanceValue(r.distanceM, view.unit);
        return;
      }
      const weight = parseWeight(input.value, view.unit);
      if (weight === null || r.weight === weight) {
        input.value = weightText(r.weight);
        return;
      }
      r.weight = weight;
      view.weightChanged(ex, n);
      view.edited(ex.exerciseId, n);
    }}
    onreorder={(next) => view.reorderSets(ex, next.map((s) => s.n))}
    onremove={view.isCompleted || view.setNumbers(ex).length <= 1 ? undefined : (s) => removeSet(s.n)}
    ondrop={({ n }, i, field, input, phase) => {
      const d = view.row(ex.exerciseId, n)?.drops?.[i];
      if (!d) return;
      if (phase === 'change') return view.editedDrop(ex, n, i);
      if (phase === 'blur') {
        input.value = field === 'reps' ? String(d.reps) : weightText(d.weight);
        return;
      }
      if (field === 'reps') {
        const value = Number(input.value);
        if (Number.isInteger(value) && value >= 1 && value <= 100) d.reps = value;
      } else {
        const value = parseWeight(input.value, view.unit);
        if (value !== null) d.weight = value;
      }
    }}
    ondropcheck={({ n }, i) => {
      const d = view.row(ex.exerciseId, n)?.drops?.[i];
      if (d) view.commitDrop(ex, n, i, !d.completed);
    }}
    ondropremove={({ n }, i) => view.removeDrop(ex, n, i)}
    onadddrop={({ n }) => view.addDrop(ex, n)}
  >
    {#snippet under(row)}
      {#if timed && view.live}
        {#if setClock.row === row.id}
          <div class="clock">
            <TimerLine label={t('workout.clockRunning')} time={setClock.label} part={setClock.progress} ember={setClock.reached}>
              <button type="button" onclick={() => setClock.cancel()}>{t('workout.clockDiscard')}</button>
              <button type="button" class="stop" onclick={() => stopClock(row.n)}><Icon name="stop" size={16} /> {t('workout.clockStop')}</button>
            </TimerLine>
          </div>
        {:else if row.active}
          <button type="button" class="start" onclick={() => setClock.start(row.id, view.row(ex!.exerciseId, row.n)?.seconds ?? 0)}><Icon name="play" size={16} /> {t('workout.clockStart')}</button>
        {/if}
      {/if}
    {/snippet}
  </SetRows>
  </div>

  {#if barWeight > 0}<PlateLine weight={barWeight} unit={view.unit} exerciseId={ex.exerciseId} />{/if}

  <RecentSessions exerciseId={ex.exerciseId} unit={view.unit} last={ex.last ?? null} />

  {#snippet mic()}
    {#if !view.isCompleted && understandsVoice()}
      <button type="button" class="round back" onclick={() => (speaking = true)} aria-label={t('voice.open')} title={t('voice.open')}><Icon name="mic" size={20} /></button>
    {/if}
  {/snippet}
  {#if isLast}
    <ActionBar
      after={mic}
      layer={6}
      label={view.finishing ? t('workout.finishing') : view.snap?.editing ? t('finish.save') : t('workout.finish')}
      disabled={view.finishing || !view.anyCompleted || view.isCompleted}
      onclick={() => (finishing = true)}
    >
      {#snippet before()}
        <button type="button" class="round back" disabled={index === 0} onclick={() => go(-1)} aria-label={t('workout.prevExercise')}><Icon name="left" size={20} /></button>
      {/snippet}
    </ActionBar>
  {:else}
    <ActionBar after={mic} layer={6} variant="neutral" label={t('workout.nextExercise')} trailingIcon="right" onclick={() => go(1)} />
  {/if}
{/if}

{#if replacing && ex}
  <WorkoutExercisePicker {view} target={ex} onclose={() => (replacing = false)} onreplaced={(next) => void goto(`/workout/${id}/${next}`, { replaceState: true })} />
{/if}
{#if speaking}<WorkoutVoiceAssistant onclose={() => (speaking = false)} />{/if}
{#if finishing}<FinishSheet {view} onclose={() => (finishing = false)} />{/if}

{#if noteOpen && ex}
  <Sheet title={t('workout.noteSheetTitle', { name: exerciseName(ex.exerciseName) })} onclose={() => !noteSaving && (noteOpen = false)}>
    <form class="note-form" onsubmit={(e) => { e.preventDefault(); void commitNote(noteDraft); }}>
      <textarea
        rows="3"
        maxlength="300"
        placeholder={t('workout.notePlaceholder')}
        aria-label={t('workout.noteTitle')}
        bind:value={noteDraft}
      ></textarea>
      <div class="note-actions">
        {#if pinnedNote}
          <button type="button" class="ghost" disabled={noteSaving} onclick={() => void commitNote('')}>{t('workout.noteClear')}</button>
        {/if}
        <button type="submit" class="primary" disabled={noteSaving} aria-busy={noteSaving}>{t('workout.noteSave')}</button>
      </div>
    </form>
  </Sheet>
{/if}

<style>
  .note-pill {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    width: 100%;
    margin: 0.75rem 0 0;
    padding: 0.7rem 0.9rem;
    border: 0;
    border-radius: var(--radius-md);
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line);
    color: var(--text);
    text-align: left;
  }
  .note-copy {
    display: grid;
    gap: 0.15rem;
    min-width: 0;
    flex: 1;
  }
  .note-k {
    color: var(--ember);
    font-size: var(--t-xs);
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  .note-v {
    font-size: var(--t-sm);
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .note-edit {
    flex: none;
    color: var(--muted);
    font-size: var(--t-xs);
    font-weight: 600;
  }
  .note-add {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    width: auto;
    min-height: 44px;
    margin: 0.35rem 0 0;
    padding: 0 0.25rem;
    border: 0;
    background: none;
    box-shadow: none;
    color: var(--muted);
    font-size: var(--t-sm);
    font-weight: 500;
  }
  .note-form {
    display: grid;
    gap: 0.75rem;
  }
  .note-form textarea {
    resize: vertical;
  }
  .note-actions {
    display: flex;
    gap: 0.5rem;
  }
  .note-actions .primary {
    flex: 1;
    margin: 0;
  }
  /* The offer to go up in weight: beside its reason, or under it when they do not fit. */
  .stepup {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
    margin-bottom: 0.625rem;
    padding: 0.625rem 0.625rem 0.625rem 0.875rem;
    border-radius: var(--radius-card);
    background: color-mix(in oklab, var(--accent) 10%, var(--surface));
  }
  .stepup p {
    flex: 1 1 10rem;
    margin: 0;
    font-size: var(--t-sm);
    text-wrap: pretty;
  }
  .stepup button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    flex: 0 1 auto;
    min-height: 44px;
    border-radius: var(--radius-pill);
    color: var(--accent-hi);
    font-size: var(--t-sm);
    font-weight: 600;
  }
  .clock {
    padding: 0 0.9rem 0.5rem;
    background: color-mix(in oklab, var(--accent) 10%, var(--surface));
  }
  .clock .stop,
  .start {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    color: var(--accent-hi);
    font-weight: 600;
  }
  .start {
    width: 100%;
    min-height: 44px;
    border-radius: 0;
    background: color-mix(in oklab, var(--accent) 10%, var(--surface));
    box-shadow: none;
    font-size: var(--t-sm);
  }
  .round {
    display: grid;
    place-items: center;
    width: 40px;
    min-height: 40px;
    height: 40px;
    padding: 0;
    border-radius: 50%;
    color: var(--text);
  }
  .round {
    display: grid;
    place-items: center;
    width: 40px;
    min-height: 40px;
    height: 40px;
    padding: 0;
    border-radius: 50%;
    color: var(--text);
  }
  .round.back {
    flex: none;
    background: var(--surface-hi);
    box-shadow: var(--shadow-card);
    width: 48px;
    height: 48px;
    min-height: 48px;
  }
</style>
