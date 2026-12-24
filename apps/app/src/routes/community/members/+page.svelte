<script lang="ts">
  import LoadError from '#lib/components/LoadError.svelte';
  import BackLink from '#lib/components/BackLink.svelte';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { t, tn } from '#lib/i18n';
  import { onMount } from 'svelte';
  import { communityMemberListSchema, type CommunityMemberDto } from '@gym-up/contracts';
  import { ApiRequestError, NetworkError } from '#lib/api/client';
  import { cachedGet } from '#lib/offline/cache';
  import { session } from '#lib/session';
  import { day } from '#lib/community';
  import AppNav from '#lib/components/AppNav.svelte';
  import Avatar from '#lib/components/Avatar.svelte';
  import Icon from '#lib/components/Icon.svelte';

  let members = $state<CommunityMemberDto[] | null>(null);
  let error = $state<string | null>(null);

  /** Who trained last goes first; those who have not trained yet close the list by name. */
  const byActivity = (list: CommunityMemberDto[]) =>
    [...list].sort((a, b) => (b.lastWorkout ?? '').localeCompare(a.lastWorkout ?? '') || a.displayName.localeCompare(b.displayName));

  onMount(async () => {
    if (!(await session.require())) return;
    try {
      members = (await cachedGet('/community/members', communityMemberListSchema, { onCached: (c) => (members = c.data.items) })).data.items;
    } catch (e) {
      error = e instanceof NetworkError ? t('community.offlineEmpty') : e instanceof ApiRequestError ? e.message : t('community.loadError');
    }
  });
</script>

<main>
  <BackLink href="/community" label={t('common.back')} onclick={() => history.back()} />
  <h1>{t('community.members')}</h1>
  {#if error}<LoadError message={error} retry={!members} />{/if}
  {#if !members && !error}
    <Skeleton rows={8} tile={44} height={60} />
  {:else if members}
    <ul class="list">
      {#each byActivity(members) as m (m.id)}
        <li>
          <a class="row-body" href="/community/members/{m.id}">
            <Avatar name={m.displayName} size={40} />
            <span class="grow">
              <strong>{m.displayName}{#if m.id === session.user?.id}<span class="muted">{' · '}{t('community.you')}</span>{/if}</strong>
              <span class="muted">
                {m.totalWorkouts ? tn('community.workouts', m.totalWorkouts) : t('community.noWorkoutYet')}{#if m.lastWorkout}{' · '}{t('community.last', { date: day(m.lastWorkout, { day: 'numeric', month: 'short' }) })}{/if}
              </span>
            </span>
            <span class="chev" aria-hidden="true"><Icon name="right" size={18} /></span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</main>

<AppNav />

<style>
  .row-body {
    min-height: 64px;
    color: var(--text);
    text-decoration: none;
  }
  .grow {
    display: grid;
    gap: 0.15rem;
  }
  .grow .muted {
    font-size: var(--t-sm);
  }
  strong {
    font-weight: 600;
  }
</style>
