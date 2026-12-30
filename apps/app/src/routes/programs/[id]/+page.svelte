<script lang="ts">
  import { attemptIds } from '#lib/attempt-ids';
  import Facts from '#lib/components/Facts.svelte';
  import { guardUnsaved } from '#lib/unsaved';
  import LoadError from '#lib/components/LoadError.svelte';
  import { withNamedDays } from '#lib/weekday-routine';
  import { dayLabel, focusLabel, programAbout, programLabel, programNameToSave } from '#lib/plan-names';
  import BackLink from '#lib/components/BackLink.svelte';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { askConfirm } from '#lib/confirm.svelte';
  import { t, tn } from '#lib/i18n';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { PROGRAM_LIMITS, programDetailDtoSchema, programListResponseSchema, type ProgramDetailDto } from '@gym-up/contracts';
  import { api, ApiRequestError, NetworkError } from '#lib/api/client';
  import { cachedGet, invalidateCache } from '#lib/offline/cache';
  import { openProgram } from '#lib/open-program';
  import { muscleLoad } from '#lib/muscle-load';
  import { muscle } from '#lib/labels';
  import { duplicateRoutineDay, saveProgram } from '#lib/programs';
  import { estimateMinutes, totalSets } from '#lib/workout-math';
  import { session } from '#lib/session';
  import BarList from '#lib/components/BarList.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import KebabButton from '#lib/components/KebabButton.svelte';
  import ProgramThumb from '#lib/components/ProgramThumb.svelte';
  import SaveBar from '#lib/components/SaveBar.svelte';
  import ActionBar from '#lib/components/ActionBar.svelte';
  import SectionHeader from '#lib/components/SectionHeader.svelte';
  import IconButton from '#lib/components/IconButton.svelte';
  import SortableRows from '#lib/components/SortableRows.svelte';
  import StatTile from '#lib/components/StatTile.svelte';
  import TitleField from '#lib/components/TitleField.svelte';
  import MuscleCoverage from '#lib/components/MuscleCoverage.svelte';
  import FloatingNotice from '#lib/components/FloatingNotice.svelte';

  type RoutineDto = ProgramDetailDto['routines'][number];

  const id = $derived(page.params.id ?? '');
  let program = $state<ProgramDetailDto | null>(null);
  let activeId = $state<string | null>(null);
  let name = $state('');
  let routines = $state<RoutineDto[]>([]);
  let error = $state<string | null>(null);
  let busy = $state(false);
  let saved = $state(false);
  let removed = $state<{ item: RoutineDto; index: number } | null>(null);

  const editable = $derived(!!program && !program.isTemplate);
  const isActive = $derived(!!program && activeId === program.id);

  // What was last loaded or saved; the save bar appears only when name or day order really differ from it.
  let baseline = $state('');
  const fingerprint = () => JSON.stringify([name.trim(), routines.map((r) => r.id)]);
  const dirty = $derived(!!baseline && fingerprint() !== baseline);
  const leaveAnyway = guardUnsaved(() => dirty);

  function show(d: ProgramDetailDto) {
    program = d;
    name = programLabel(d.name);
    routines = withNamedDays(d.routines);
    baseline = fingerprint();
    // The server's copy brought it back: there is nothing left to undo.
    if (routines.some((r) => r.id === removed?.item.id)) removed = null;
  }

  onMount(async () => {
    if (!(await session.require())) return;
    try {
      if ((await openProgram(id, show, () => dirty)).lost) error = t('programs.changedElsewhere');
      activeId = (await cachedGet('/programs', programListResponseSchema, { onCached: (c) => (activeId = c.data.activeProgramId) })).data.activeProgramId;
    } catch (e) {
      error =
        e instanceof NetworkError
          ? t('programs.offlineNotSaved')
          : e instanceof ApiRequestError && e.status === 404
            ? t('programs.notFound')
            : t('programs.loadOneError');
    }
  });

  const allExercises = $derived(routines.flatMap((r) => r.exercises));
  const setsTotal = $derived(totalSets(allExercises));
  /** Planned working sets per muscle in one full rotation (primary muscle only), most first. */
  const perMuscle = $derived.by(() => {
    const m = new Map<string, number>();
    for (const e of allExercises) m.set(e.muscleGroup, (m.get(e.muscleGroup) ?? 0) + e.targetSets);
    return [...m].sort((a, b) => b[1] - a[1]);
  });
  const setsPerMuscle = $derived(perMuscle.map(([k, v]) => ({ label: muscle(k), value: v })));
  const routineMuscles = (r: RoutineDto) => [...new Set(r.exercises.map((e) => e.muscleGroup))];

  function remove(item: RoutineDto) {
    const index = routines.findIndex((r) => r.id === item.id);
    if (index < 0) return;
    routines.splice(index, 1);
    removed = { item, index };
    saved = false;
  }

  function undo() {
    if (!removed) return;
    routines.splice(removed.index, 0, removed.item);
    removed = null;
    saved = false;
  }

  function duplicate(item: RoutineDto) {
    const next = duplicateRoutineDay($state.snapshot(routines) as RoutineDto[], $state.snapshot(item) as RoutineDto, t('programs.copyOf', { name: dayLabel(item.name) }));
    if (!next) return;
    routines = next;
    saved = false;
  }

  async function persist(): Promise<boolean> {
    if (!program || busy) return false;
    busy = true;
    error = null;
    try {
      show(
        await saveProgram({ ...program, routines: withNamedDays(program.routines) }, { name: programNameToSave(name, program.name), routines: $state.snapshot(routines) as ProgramDetailDto['routines'] }),
      );
      await invalidateCache(['/programs', '/workouts/today']);
      saved = true;
      return true;
    } catch (e) {
      error = e instanceof NetworkError ? t('programs.saveOffline') : e instanceof ApiRequestError ? e.message : t('programs.saveError');
      return false;
    } finally {
      busy = false;
    }
  }

  /** A new day is saved right away so its editor can load it from the server. */
  async function addRoutine() {
    if (!program || busy || routines.length >= PROGRAM_LIMITS.routines) return;
    const fresh: RoutineDto = { id: crypto.randomUUID(), dayNumber: routines.length + 1, name: t('programs.dayN', { n: routines.length + 1 }), focus: '', notes: null, exercises: [] };
    routines.push(fresh);
    if (await persist()) await goto(`/programs/${id}/${fresh.id}`);
    else routines.pop();
  }

  async function act(fn: () => Promise<unknown>, fallback: string) {
    if (busy) return;
    busy = true;
    error = null;
    try {
      await fn();
    } catch (e) {
      error = e instanceof ApiRequestError ? e.message : fallback;
    }
    busy = false;
  }

  const activate = () =>
    act(async () => {
      await api(`/programs/${id}/activate`, { method: 'POST' });
      await invalidateCache(['/programs', '/workouts/today']);
      activeId = id;
    }, t('programs.activateOffline'));

  const ids = attemptIds();
  const adopt = () =>
    act(async () => {
      const copy = await api<ProgramDetailDto>(`/programs/${id}/adopt`, { method: 'POST', body: { id: ids.for(id) }, schema: programDetailDtoSchema });
      ids.done(id);
      await invalidateCache(['/programs', '/workouts/today']);
      await goto(`/programs/${copy.id}`);
    }, t('programs.adoptOffline'));

  async function archive() {
    if (!await askConfirm(t('programs.archiveConfirm'))) return;
    await act(async () => {
      await api(`/programs/${id}`, { method: 'DELETE' });
      await invalidateCache(['/programs', '/workouts/today']);
      leaveAnyway();
      await goto('/programs');
    }, t('programs.archiveError'));
  }
</script>

<main>
  <BackLink href="/programs" label={t('nav.train')} />
  {#if error}<LoadError message={error} retry={!program && error !== t('programs.notFound')} />{/if}
  {#if !program && !error}
    <Skeleton rows={5} tile={44} height={68} />
  {:else if program}
    <header class="hero fit">
      <ProgramThumb muscles={perMuscle.map(([k]) => k)} size={72} />
      <div class="hero-text">
        {#if editable}
          <!-- The name is a field here; the heading still names the screen (screen readers, the tab's title). -->
          <h1 class="sr-only">{programLabel(program.name)}</h1>
          <TitleField label={t('programs.nameLabel')} bind:value={name} onedit={() => (saved = false)} />
        {:else}
          <h1>{programLabel(program.name)}</h1>
        {/if}
        {#if isActive}
          <span class="active"><span class="dot"></span>{t('programs.active')}</span>
        {:else if editable && routines.length > 0}
          <button type="button" class="ghost activate" disabled={busy} onclick={activate}>{t('programs.makeActive')}</button>
        {:else if program.description}
          <span class="muted desc">{programAbout(program)}</span>
        {/if}
      </div>
    </header>

    <div class="stats">
      <StatTile size="sm" label={t('programs.stat.days')} value={routines.length} />
      <StatTile size="sm" label={t('programs.stat.exercises')} value={allExercises.length} />
      <StatTile size="sm" label={t('programs.stat.setsPerWeek')} value={setsTotal} />
    </div>

    {#if allExercises.length}
      <MuscleCoverage muscles={muscleLoad(allExercises)} />
    {/if}

    <SectionHeader title={t('programs.daysTitle')}>
      {#snippet action()}
        {#if editable}
          <IconButton label={t('programs.addDay')} onclick={addRoutine} disabled={busy || routines.length >= PROGRAM_LIMITS.routines} />
        {/if}
      {/snippet}
    </SectionHeader>

    {#if routines.length === 0}
      <button type="button" class="add-row" disabled={!editable || busy} onclick={addRoutine}><Icon name="plus" size={18} /> {t('programs.addFirstDay')}</button>
    {:else}
      <SortableRows
        grouped
        items={routines}
        key={(r) => r.id}
        disabled={!editable}
        label={(r) => dayLabel(r.name)}
        description={editable ? t('programs.daysHint') : undefined}
        onreorder={(next) => ((routines = next), (saved = false))}
        onduplicate={editable && routines.length < PROGRAM_LIMITS.routines ? duplicate : undefined}
        onremove={editable ? remove : undefined}
      >
        {#snippet row(r, i, menu)}
          <div class="day-wrap">
            <a class="day fit" href={`/programs/${id}/${r.id}`}>
              <span class="num">{i + 1}</span>
              <span class="grow">
                <strong>{dayLabel(r.name)}</strong>
                <span class="muted">
                  {#if r.exercises.length}
                    <Facts of={[r.focus && focusLabel(r.focus), tn('programs.exercises', r.exercises.length), t('programs.minutes', { n: estimateMinutes(r.exercises) })]} />
                  {:else}
                    {t('programs.noExercisesYet')}
                  {/if}
                </span>
              </span>
              <ProgramThumb muscles={routineMuscles(r)} size={44} />
            </a>
            {#if menu}<KebabButton onclick={menu} />{/if}
          </div>
        {/snippet}
      </SortableRows>
    {/if}

    {#if setsPerMuscle.length}
      <section class="card chart">
        <SectionHeader title={t('programs.setsPerMuscle')} subtitle={t('programs.setsPerMuscleSub')} />
        <BarList items={setsPerMuscle} />
      </section>
    {/if}

    {#if editable}
      <p class="archive"><button type="button" class="danger-link" disabled={busy} onclick={archive}><Icon name="trash" size={16} /> {t('programs.archive')}</button></p>
    {/if}
  {/if}
</main>

{#if program && !program.isTemplate}
  <SaveBar {dirty} {saved} {busy} disabled={!name.trim()} onsave={persist} />
{:else if program}
  <ActionBar label={t('programs.useThis')} disabled={busy} onclick={adopt} />
{/if}

{#if removed}
  <FloatingNotice
    placement="bottom"
    ms={5000}
    autoDismiss
    icon="trash"
    message={t('programs.removed', { name: removed.item.name })}
    actions={[{ label: t('common.undo'), onclick: undo }]}
    ondismiss={() => (removed = null)}
  />
{/if}

<style>
  .hero {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin: 0.25rem 0 1rem;
  }
  .hero-text {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 0.3rem;
    justify-items: start;
  }
  .hero h1 {
    margin: 0;
  }
  .desc {
    font-size: var(--t-sm);
  }
  .active {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--accent-hi);
    font-size: var(--t-sm);
    font-weight: 600;
  }
  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent);
  }
  .activate {
    min-height: 32px;
    padding: 0 0.6rem;
    margin-left: -0.6rem;
    color: var(--accent-hi);
    font-size: var(--t-sm);
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 5rem), 1fr));
    gap: 0.5rem;
    margin-bottom: 0.5rem;
  }
  .day-wrap {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding-right: 0.25rem;
  }
  .day-wrap > .day {
    flex: 1;
    min-width: 0;
  }
  .day {
    display: flex;
    align-items: center;
    /* Capped so very large text keeps the width for words, not for gaps. */
    gap: min(0.8rem, 4vw);
    min-height: 72px;
    padding: 0.6rem min(0.9rem, 4vw);
    border-radius: inherit;
    color: var(--text);
    text-decoration: none;
  }
  .day:active {
    background: var(--surface-hi);
  }
  .num {
    flex: none;
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--surface-hi);
    color: var(--muted);
    font-size: var(--t-sm);
    font-weight: 600;
  }
  .grow {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 0.15rem;
  }
  .grow strong {
    font-weight: 600;
  }
  .grow .muted {
    font-size: var(--t-sm);
    overflow-wrap: anywhere;
  }
  .chart {
    margin-top: 1.5rem;
  }
  .archive {
    margin: 1.5rem 0 0;
  }
</style>
