<script lang="ts">
  import LoadError from '#lib/components/LoadError.svelte';
  import { isOthers } from '#lib/exercise-filter';
  import BackLink from '#lib/components/BackLink.svelte';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { askConfirm } from '#lib/confirm.svelte';
  import { exerciseName } from '#lib/exercise-name';
  import { t } from '#lib/i18n';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { libraryExerciseDtoSchema, type LibraryExerciseDto } from '@gym-up/contracts';
  import { api, ApiRequestError, NetworkError } from '#lib/api/client';
  import { cachedGet, invalidateCache } from '#lib/offline/cache';
  import { session } from '#lib/session';
  import Icon from '#lib/components/Icon.svelte';
  import RecentSessions from '#lib/components/RecentSessions.svelte';
  import ExerciseHero from '#lib/components/ExerciseHero.svelte';
  import IconButton from '#lib/components/IconButton.svelte';
  import { setFavorite } from '#lib/favorites';

  const id = $derived(page.params.id ?? '');
  let exercise = $state<LibraryExerciseDto | null>(null);
  let error = $state<string | null>(null);
  let busy = $state(false);

  onMount(async () => {
    if (!(await session.require())) return;
    try {
      exercise = (await cachedGet(`/exercises/${id}`, libraryExerciseDtoSchema, { onCached: (c) => (exercise = c.data) })).data;
    } catch (e) {
      error =
        e instanceof NetworkError
          ? t('exercise.offlineNotSaved')
          : e instanceof ApiRequestError && e.status === 404
            ? t('exercise.notFound')
            : t('exercise.loadError');
    }
  });

  const mine = $derived(exercise?.isCustom && exercise.ownerId === session.user?.id);

  /** Starred exercises lead the picker (DR-0041). Local first: works offline, the outbox tells the server. */
  async function toggleFavorite() {
    if (!exercise) return;
    exercise = { ...exercise, isFavorite: !exercise.isFavorite };
    await setFavorite(exercise.id, exercise.isFavorite);
  }
  async function archive() {
    if (busy) return;
    if (!await askConfirm(t('exercise.archiveConfirm'))) return;
    busy = true;
    error = null;
    try {
      await api(`/exercises/${id}`, { method: 'DELETE' });
      await invalidateCache(['/exercises']);
      await goto('/library');
    } catch (e) {
      error = e instanceof ApiRequestError ? e.message : t('programs.archiveError');
      busy = false;
    }
  }
</script>

<main>
  <div class="top">
    <BackLink href="/library" label={t('library.title')} />
    {#if exercise && !exercise.isArchived && !isOthers(exercise, session.user?.id)}
      <IconButton
        icon="star"
        pressed={exercise.isFavorite}
        label={exercise.isFavorite ? t('exercise.unfavorite') : t('exercise.favorite')}
        onclick={toggleFavorite}
      />
    {/if}
  </div>
  {#if error}<LoadError message={error} retry={!exercise && error !== t('exercise.notFound')} />{/if}
  {#if exercise}
    {#if exercise.isArchived}<p class="muted">{t('exercise.archived')}</p>{/if}

    <ExerciseHero inset {exercise} name={exerciseName(exercise.name)} />
    <RecentSessions exerciseId={exercise.id} unit={session.user?.weightUnit ?? 'kg'} emptyNote />

    {#if mine && !exercise.isArchived}
      <div class="actions">
        <a class="edit" href={`/library/${id}/edit`}><Icon name="edit" size={16} /> {t('common.edit')}</a>
        <button type="button" class="danger" disabled={busy} aria-busy={busy} onclick={archive}><Icon name="trash" size={16} /> {t('exercise.archive')}</button>
      </div>
    {/if}
  {:else if !error}
    <Skeleton variant="card" rows={3} height={160} />
  {/if}
</main>

<style>
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }
  .actions {
    display: flex;
    gap: 0.5rem;
    margin-top: 1.25rem;
  }
  .actions > * {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    font-size: var(--t-sm);
  }
  .edit {
    min-height: var(--control);
    border-radius: var(--radius-sm);
    background: var(--surface-hi);
    box-shadow: 0 0 0 1px var(--line) inset;
    color: var(--text);
    font-weight: 550;
    text-decoration: none;
  }
</style>
