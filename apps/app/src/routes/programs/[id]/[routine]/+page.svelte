<script lang="ts">
  import { guardUnsaved } from '#lib/unsaved';
  import LoadError from '#lib/components/LoadError.svelte';
  import { withNamedDays } from '#lib/weekday-routine';
  import { dayLabel, dayNameToSave, focusLabel, programLabel, renamedForDay } from '#lib/plan-names';
  import BackLink from '#lib/components/BackLink.svelte';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import TitleField from '#lib/components/TitleField.svelte';
  import { askConfirm } from '#lib/confirm.svelte';
  import { exerciseName } from '#lib/exercise-name';
  import { t, tn } from '#lib/i18n';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { slide } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import {
    PROGRAM_LIMITS,
    libraryExerciseListResponseSchema,
    programDetailDtoSchema,
    todayWorkoutResponseSchema,
    type LibraryExerciseDto,
    type ProgramDetailDto,
    type SetPlan,
  } from '@gym-up/contracts';
  import { api, ApiRequestError, NetworkError } from '#lib/api/client';
  import { cachedGet, invalidateCache } from '#lib/offline/cache';
  import { openProgram } from '#lib/open-program';
  import { muscleLoad } from '#lib/muscle-load';
  import { equipment, muscle } from '#lib/labels';
  import { targetText } from '#lib/set-text';
  import { clock, isTimed } from '#lib/timed';
  import { REST_SECONDS } from '#lib/offline/rest.svelte';
  import Select from '#lib/components/Select.svelte';
  import { saveProgram } from '#lib/programs';
  import { session } from '#lib/session';
  import ExercisePicker from '#lib/components/ExercisePicker.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import MuscleFigure from '#lib/components/MuscleFigure.svelte';
  import SortableRows from '#lib/components/SortableRows.svelte';
  import KebabButton from '#lib/components/KebabButton.svelte';
  import SetPlanEditor from '#lib/components/SetPlanEditor.svelte';
  import MuscleCoverage from '#lib/components/MuscleCoverage.svelte';
  import SaveBar from '#lib/components/SaveBar.svelte';
  import SectionHeader from '#lib/components/SectionHeader.svelte';
  import IconButton from '#lib/components/IconButton.svelte';
  import PastDaySheet from '#lib/components/PastDaySheet.svelte';
  import Overlay from '#lib/components/Overlay.svelte';
  import OverflowMenu from '#lib/components/OverflowMenu.svelte';
  import ExerciseHero from '#lib/components/ExerciseHero.svelte';
  import RecentSessions from '#lib/components/RecentSessions.svelte';
  import WeekdayPicker from '#lib/components/WeekdayPicker.svelte';
  import FloatingNotice from '#lib/components/FloatingNotice.svelte';
  import { goto } from '$app/navigation';
  import { startRoutine } from '#lib/offline/start-workout';

  interface Draft {
    key: string;
    id?: string;
    exerciseId: string;
    exerciseName: string;
    muscleGroup: string;
    secondaryMuscles: string[];
    /** How it is measured: by time, its sets ask for one instead of reps. */
    type?: string;
    targetSets: number;
    targetReps: number;
    warmupSets: number;
    restSeconds: number | null;
    notes: string | null;
    sets: SetPlan;
  }

  /** Rests to choose from, plus the one a routine already has. */
  const restOptions = (current: number | null) =>
    [...new Set([0, 30, 45, 60, REST_SECONDS, 120, 150, 180, 240, 300, ...(current === null ? [] : [current])])]
      .sort((a, b) => a - b)
      .map((s) => ({ value: String(s), label: s ? clock(s) : t('workout.noRest') }));

  /** Older servers do not say how an exercise is measured: the library does. */
  const measure = (e: { type?: string; exerciseId: string }) => e.type ?? library.find((x) => x.id === e.exerciseId)?.exerciseType;

  /** Reps and kind of each set; old routines without a plan get `targetSets` normal sets. */
  const planOf = (e: { sets?: SetPlan | null; targetSets: number; targetReps: number }): SetPlan =>
    e.sets?.length ? e.sets.map((s) => ({ ...s })) : Array.from({ length: e.targetSets }, () => ({ reps: e.targetReps, type: 'normal' as const }));

  /** Keeps the summary columns in step with the plan. */
  function planChanged(e: Draft) {
    e.targetSets = e.sets.length;
    e.targetReps = (e.sets.find((s) => s.type === 'normal') ?? e.sets[0]!).reps;
    e.warmupSets = e.sets.filter((s) => s.type === 'warmup').length;
    touch();
  }

  const programId = $derived(page.params.id ?? '');
  const routineId = $derived(page.params.routine ?? '');

  let detail = $state<ProgramDetailDto | null>(null);
  let name = $state('');
  let focus = $state('');
  // Planned weekdays of this routine (0 = Sunday … 6 = Saturday).
  let weekday = $state<number[]>([]);
  // Last session's working-set weights (kg) per exercise, to tease a planned weight that goes below them.
  let lastWeights = $state<Record<string, number[]>>({});
  $effect(() => {
    if (!routineId) return;
    cachedGet(`/workouts/routine/${routineId}`, todayWorkoutResponseSchema)
      .then((r) => {
        if (r.data.kind !== 'workout_day') return;
        lastWeights = Object.fromEntries(
          r.data.exercises.filter((e) => e.last).map((e) => [e.exerciseId, e.last!.sets?.map((s) => s.weight) ?? [e.last!.weight]]),
        );
      })
      .catch(() => {});
  });
  let exercises = $state<Draft[]>([]);
  let library = $state.raw<LibraryExerciseDto[]>([]);
  let error = $state<string | null>(null);
  let busy = $state(false);
  // What was last loaded or saved; the save bar shows only when the routine really differs from it.
  let baseline = $state('');
  const fingerprint = () =>
    JSON.stringify({ name: name.trim(), focus: focus.trim(), weekdays: [...weekday].sort((a, b) => a - b), exercises: exercises.map((e) => [e.exerciseId, e.sets, e.restSeconds, e.notes]) });
  const dirty = $derived(!!baseline && fingerprint() !== baseline);
  guardUnsaved(() => dirty);
  let saved = $state(false);
  // The exercise shown on its own screen (details + its sets).
  let open = $state<string | null>(null);
  const openDraft = $derived(open ? exercises.find((e) => e.key === open) : undefined);
  let picker = $state<{ mode: 'add' } | { mode: 'replace'; target: Draft } | null>(null);
  let removed = $state<{ item: Draft; index: number } | null>(null);

  const editable = $derived(!!detail && !detail.isTemplate);

  onMount(async () => {
    if (!(await session.require())) return;
    try {
      // The saved copy paints at once; the server copy replaces it, since saving sends the whole program.
      const show = (d: ProgramDetailDto) => {
        detail = { ...d, routines: withNamedDays(d.routines) };
        const r = detail.routines.find((x) => x.id === routineId);
        if (!r) return;
        name = dayLabel(r.name);
        focus = focusLabel(r.focus);
        weekday = r.weekdays ?? (r.weekday === null || r.weekday === undefined ? [] : [r.weekday]);
        exercises = r.exercises.map((e) => ({ ...e, key: e.id, secondaryMuscles: e.secondaryMuscles ?? [], sets: planOf(e) }));
        baseline = fingerprint();
        // The server's copy brought it back: there is nothing left to undo.
        if (exercises.some((e) => e.key === removed?.item.key)) removed = null;
        // Home links straight to one exercise (?exercise=<exerciseId>) to edit it.
        const want = page.url.searchParams.get('exercise');
        if (want && !open) open = exercises.find((e) => e.exerciseId === want)?.key ?? null;
      };
      const res = await openProgram(programId, show, () => dirty);
      if (!res.data.routines.some((r) => r.id === routineId)) {
        error = t('routine.notFound');
        return;
      }
      if (res.stale) error = t('routine.staleReadOnly');
      else if (res.lost) error = t('programs.changedElsewhere');
      if (!res.data.isTemplate) library = (await cachedGet('/exercises', libraryExerciseListResponseSchema)).data.items;
    } catch (e) {
      error =
        e instanceof NetworkError
          ? t('routine.offline')
          : e instanceof ApiRequestError && e.status === 404
            ? t('programs.notFound')
            : t('routine.loadError');
    }
  });

  const touch = () => {
    saved = false;
  };

  const fromLibrary = (ex: LibraryExerciseDto) => ({
    exerciseId: ex.id,
    exerciseName: ex.name,
    muscleGroup: ex.primaryMuscle,
    secondaryMuscles: ex.secondaryMuscles,
    type: ex.exerciseType,
  });

  function pick(ex: LibraryExerciseDto) {
    const p = picker;
    picker = null;
    if (!p) return;
    if (p.mode === 'replace') {
      // The slot keeps its sets and reps; only the movement changes. A time means nothing to one counted in reps.
      const i = exercises.findIndex((e) => e.key === p.target.key);
      if (i >= 0) {
        const slot = exercises[i]!;
        exercises[i] = { ...slot, ...fromLibrary(ex), sets: isTimed(ex.exerciseType) ? slot.sets : slot.sets.map(({ seconds: _, ...s }) => s) };
      }
    } else if (exercises.length < PROGRAM_LIMITS.exercises) {
      const d: Draft = { key: crypto.randomUUID(), ...fromLibrary(ex), targetSets: 3, targetReps: 10, warmupSets: 0, restSeconds: null, notes: null, sets: planOf({ targetSets: 3, targetReps: 10 }) };
      exercises.push(d);
      if (removed?.item.exerciseId === ex.id) removed = null;
      open = d.key;
    }
    touch();
  }

  function pickMany(selected: LibraryExerciseDto[]) {
    const room = PROGRAM_LIMITS.exercises - exercises.length;
    if (room <= 0) return;
    const existing = new Set(exercises.map((exercise) => exercise.exerciseId));
    let added = 0;
    for (const exercise of selected) {
      if (existing.has(exercise.id) || exercises.length >= PROGRAM_LIMITS.exercises) continue;
      exercises.push({
        key: crypto.randomUUID(),
        ...fromLibrary(exercise),
        targetSets: 3,
        targetReps: 10,
        warmupSets: 0,
        restSeconds: null,
        notes: null,
        sets: planOf({ targetSets: 3, targetReps: 10 }),
      });
      if (removed?.item.exerciseId === exercise.id) removed = null;
      existing.add(exercise.id);
      added++;
    }
    picker = null;
    if (added) touch();
  }

  function remove(item: Draft) {
    const index = exercises.findIndex((e) => e.key === item.key);
    if (index < 0) return;
    exercises.splice(index, 1);
    removed = { item, index };
    touch();
  }

  // Capture the draft before closing: `openDraft` (and the template's `d`) then becomes undefined.
  function replaceFromDetail(item: Draft) {
    open = null;
    picker = { mode: 'replace', target: item };
  }

  function removeFromDetail(item: Draft) {
    open = null;
    remove(item);
  }

  function undo() {
    if (!removed) return;
    exercises.splice(removed.index, 0, removed.item);
    removed = null;
    touch();
  }

  async function save() {
    if (!detail) return;
    busy = true;
    error = null;
    try {
      const routines = detail.routines.map((r) =>
        r.id === routineId
          ? { ...r, name: dayNameToSave(name, r.name), focus, weekday: weekday[0] ?? null, weekdays: [...weekday], exercises: exercises.map((e) => ({ ...e, muscleGroup: e.muscleGroup, id: e.id ?? crypto.randomUUID() })) }
          : r,
      );
      detail = await saveProgram(detail, { routines: routines as ProgramDetailDto['routines'] });
      const r = detail.routines.find((x) => x.id === routineId);
      if (r) exercises = r.exercises.map((e) => ({ ...e, key: e.id, secondaryMuscles: e.secondaryMuscles ?? [], sets: planOf(e) }));
      baseline = fingerprint();
      await invalidateCache(['/programs', '/workouts/today']);
      saved = true;
    } catch (e) {
      error =
        e instanceof NetworkError
          ? t('routine.saveOffline')
          : e instanceof ApiRequestError
            ? e.message
            : t('programs.saveError');
    }
    busy = false;
  }

  let starting = $state(false);

  /** Starts this routine today, whatever the rotation says; opens the workout under way. */
  let pastDay = $state(false);

  /**
   * Starts this routine today, or logs it for an earlier `day`. Lands on the workout itself, not its first
   * exercise: from there the whole routine is in view and system back returns here, not to an exercise.
   */
  async function start(day?: string) {
    pastDay = false;
    starting = true;
    error = null;
    try {
      const out = await startRoutine(routineId, async (n) => await askConfirm(t('routine.replaceConfirm', { current: n, name })), day);
      if (out.kind === 'started') {
        await goto(`/workout/${out.workoutId}`);
        return;
      }
      if (out.kind === 'missing') error = t('routine.loadError');
    } catch (e) {
      error = e instanceof NetworkError ? t('routine.startOffline') : e instanceof ApiRequestError ? e.message : t('routine.startError');
    }
    starting = false;
  }
</script>

<main>
  <BackLink href={`/programs/${programId}`} label={detail ? programLabel(detail.name) : t('routine.program')} />
  {#if error}<LoadError message={error} retry={!detail && error !== t('programs.notFound')} />{/if}
  {#if !detail && !error}
    <Skeleton rows={6} tile={64} height={88} />
  {:else if detail}
    {#if editable}
      <TitleField label={t('routine.name')} placeholder={t('routine.name')} bind:value={name} onedit={touch} />
      <input class="focus" maxlength="80" aria-label={t('routine.focus')} placeholder={t('routine.focusPlaceholder')} bind:value={focus} oninput={touch} />
      <div class="weekday">
        <span class="muted">{t('routine.weekday')}</span>
        <WeekdayPicker bind:selected={weekday} multiple={true} label={t('routine.weekday')} onchange={() => { name = renamedForDay(name, weekday); touch(); }} />
      </div>
    {:else}
      <h1>{name}</h1>
      <p class="muted">{focus}</p>
    {/if}

    {#if exercises.length}
      <MuscleCoverage muscles={muscleLoad(exercises)} />
    {/if}

    <SectionHeader title={tn('programs.exercises', exercises.length)}>
      {#snippet action()}
        {#if editable}
          <IconButton label={t('routine.addExercise')} onclick={() => (picker = { mode: 'add' })} disabled={exercises.length >= PROGRAM_LIMITS.exercises} />
        {/if}
      {/snippet}
    </SectionHeader>

    {#if exercises.length === 0}
      <section class="card empty">
        <p>{t('routine.empty')}</p>
        {#if editable}<button class="primary" onclick={() => (picker = { mode: 'add' })}>{t('routine.addFirst')}</button>{/if}
      </section>
    {:else}
      <SortableRows
        grouped
        items={exercises}
        key={(e) => e.key}
        disabled={!editable}
        onreorder={(next) => {
          exercises = next;
          touch();
        }}
        onremove={editable ? remove : undefined}
        onreplace={editable ? (item) => (picker = { mode: 'replace', target: item }) : undefined}
        help={{ id: 'routine', text: t('routine.hint') }}
        label={(e) => exerciseName(e.exerciseName)}
      >
        {#snippet row(e, _i, menu)}
          <div class="ex">
            <button type="button" class="head-row" onclick={() => (open = e.key)}>
              <span class="tile"><MuscleFigure primary={e.muscleGroup} secondary={e.secondaryMuscles} size={22} /></span>
              <span class="grow">
                <strong>{exerciseName(e.exerciseName)}</strong>
                <span class="muted">{#if library.find((x) => x.id === e.exerciseId)?.equipment}{equipment(library.find((x) => x.id === e.exerciseId)!.equipment)} ·{' '}{/if}{muscle(e.muscleGroup)} · {tn('routine.sets', e.targetSets)} · {targetText({ ...e, type: measure(e) })}{#if e.sets.some((s) => s.type !== 'normal')} · {e.sets.filter((s) => s.type !== 'normal').map((s) => ({ warmup: t('plan.short.warmup'), drop: t('plan.short.drop'), failure: t('plan.short.failure') })[s.type as 'warmup']).join(' ')}{/if}</span>
              </span>
              {#if !menu}<span class="chev" aria-hidden="true"><Icon name="right" size={18} /></span>{/if}
            </button>
            {#if menu}<KebabButton onclick={menu} />{/if}
          </div>
        {/snippet}
      </SortableRows>
    {/if}

  {/if}
</main>

{#if detail && editable}
  <SaveBar
    {dirty}
    {saved}
    {busy}
    disabled={!name.trim()}
    label={t('routine.save')}
    onsave={save}
    action={exercises.length ? { label: starting ? t('routine.starting') : t('routine.start'), icon: 'bolt', busy: starting, onclick: () => start() } : undefined}
  >
    {#snippet secondary()}
      <button type="button" disabled={starting} onclick={() => (pastDay = true)}><Icon name="history" size={16} /> {t('routine.logPast')}</button>
    {/snippet}
  </SaveBar>
{/if}

{#if openDraft}
  {@const d = openDraft}
  <Overlay title={exerciseName(d.exerciseName)} hideTitle onclose={() => (open = null)}>
    {#snippet trailing()}
      {#if editable}
        <OverflowMenu
          items={[
            { label: t('routine.replaceExercise'), icon: 'swap', onselect: () => replaceFromDetail(d) },
            { label: t('common.remove'), icon: 'trash', danger: true, onselect: () => removeFromDetail(d) },
          ]}
        />
      {:else}
        <span></span>
      {/if}
    {/snippet}
    <ExerciseHero
      inset
      exercise={library.find((x) => x.id === d.exerciseId) ?? { id: d.exerciseId, primaryMuscle: d.muscleGroup, secondaryMuscles: d.secondaryMuscles }}
      name={exerciseName(d.exerciseName)}
    />
    {#if editable}
      <section class="exercise-settings">
        <SetPlanEditor title={t('routine.setsTitle')} type={measure(d)} bind:sets={d.sets} unit={session.user?.weightUnit ?? 'kg'} last={lastWeights[d.exerciseId] ?? []} onchange={() => planChanged(d)} />
        <label class="rest-field">
          <span>{t('routine.rest')}</span>
          <Select
            label={t('routine.rest')}
            value={String(d.restSeconds ?? REST_SECONDS)}
            options={restOptions(d.restSeconds)}
            onchange={(v) => {
              d.restSeconds = Number(v);
              touch();
            }}
          />
        </label>
      </section>
    {/if}
    <RecentSessions exerciseId={d.exerciseId} unit={session.user?.weightUnit ?? 'kg'} />
  </Overlay>
{/if}

{#if pastDay}
  <PastDaySheet onpick={(d) => start(d)} onclose={() => (pastDay = false)} />
{/if}

{#if picker}
  <ExercisePicker
    exercises={library}
    present={exercises.map((e) => e.exerciseId)}
    insteadOf={picker.mode === 'replace' ? picker.target.exerciseId : undefined}
    title={picker.mode === 'replace' ? t('routine.replace', { name: exerciseName(picker.target.exerciseName) }) : t('routine.addExercise')}
    onpick={pick}
    onadd={pickMany}
    allowMultiple={picker.mode === 'add'}
    maxSelection={picker.mode === 'add' ? PROGRAM_LIMITS.exercises - exercises.length : undefined}
    onclose={() => (picker = null)}
  />
{/if}
{#if removed}
  <FloatingNotice
    placement="bottom"
    ms={5000}
    autoDismiss
    icon="trash"
    message={t('programs.removed', { name: exerciseName(removed.item.exerciseName) })}
    actions={[{ label: t('common.undo'), onclick: undo }]}
    ondismiss={() => (removed = null)}
  />
{/if}

<style>
  .focus {
    width: 100%;
    margin-top: 0.5rem;
  }
  .ex {
    display: flex;
    align-items: center;
    padding-right: 0.25rem;
  }
  .head-row {
    flex: 1;
    min-width: 0;
    min-height: 56px;
    display: flex;
    align-items: center;
    gap: 0.7rem;
    padding: 0.5rem 0.75rem 0.5rem 0.6rem;
    border-radius: 0;
    background: none;
    box-shadow: none;
    text-align: left;
    color: var(--text);
    font-weight: 400;
  }
  .tile {
    flex: none;
    display: grid;
    place-items: center;
    width: 40px;
    height: 44px;
    border-radius: var(--radius-sm);
    background: var(--surface-hi);
    box-shadow: 0 0 0 1px var(--line) inset;
  }
  .grow {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 0.1rem;
  }
  .grow strong {
    font-size: var(--t-md);
    font-weight: 550;
    line-height: 1.25;
  }
  .grow .muted {
    font-size: var(--t-sm);
  }
  .weekday {
    display: grid;
    gap: 0.4rem;
    margin-block: 0.75rem 1.25rem;
    font-size: var(--t-sm);
  }
  .rest-field {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 0.75rem;
    margin-top: 1rem;
  }
  .rest-field > :global(.select) {
    flex: 0 1 9rem;
  }
  .exercise-settings {
    margin-top: 0.5rem;
  }
  .exercise-settings > :global(:first-child) {
    margin-top: 0;
  }
</style>
