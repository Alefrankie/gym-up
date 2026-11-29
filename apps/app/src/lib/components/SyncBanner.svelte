<script lang="ts">
  import { t, tn } from '#lib/i18n';
  import { sync } from '#lib/offline/sync.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import FloatingNotice from './FloatingNotice.svelte';

  // A change that reaches the server within a few seconds is nothing to report: only offline or stuck sends show.
  let stuck = $state(false);
  $effect(() => {
    if (sync.pending === 0) {
      stuck = false;
      return;
    }
    const timer = setTimeout(() => (stuck = true), 5000);
    return () => clearTimeout(timer);
  });
  const show = $derived((sync.pending > 0 && (sync.offline || stuck)) || sync.failed.length > 0);
</script>

<!-- Island capsules at the top (DR-0037), like every other notice; they never push the screen around. -->
{#if show}
<div class="dock">
  {#if sync.pending > 0 && (sync.offline || stuck)}
  <FloatingNotice placement="stacked">
      <div class="banner" role="status">
        <span class="msg">
          <Icon name="cloud" size={16} />
          <span>
            {sync.offline ? t('sync.offline') : sync.syncing ? t('sync.syncing') : t('sync.pending')}:
            {tn('sync.changesToSend', sync.pending)}
          </span>
        </span>
        {#if !sync.syncing}
          <button type="button" onclick={() => sync.kick(true)}>{t('sync.retry')}</button>
        {/if}
      </div>
  </FloatingNotice>
  {/if}
  {#each sync.failed as item (item.seq)}
    <FloatingNotice placement="stacked">
      <div class="banner err" role="alert">
        <span class="msg">
          <Icon name="alert" size={16} />
          <span>{t('sync.failed', { error: item.error })}</span>
        </span>
        <span class="actions">
          <button type="button" onclick={() => sync.retry(item.seq)}>{t('sync.retry')}</button>
          <button type="button" class="ghost" onclick={() => sync.discard(item.seq)}>{t('sync.discard')}</button>
        </span>
      </div>
    </FloatingNotice>
  {/each}
</div>
{/if}

<style>
  .dock {
    position: fixed;
    left: 1rem;
    right: 1rem;
    top: calc(env(safe-area-inset-top) + 0.75rem);
    z-index: 30;
    max-width: 26rem;
    justify-items: center;
    margin: 0 auto;
    display: grid;
    gap: 0.4rem;
    pointer-events: none;
  }
  .dock > :global(*) {
    pointer-events: auto;
  }
  .banner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    margin: 0;
    font-size: var(--t-sm);
    color: var(--text);
  }
  .msg {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--ember);
  }
  .msg span {
    color: var(--text);
  }
  .banner.err .msg {
    color: var(--danger);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }
  .banner { padding-left: 0.4rem; }
  button {
    min-height: 36px;
    padding: 0 0.85rem;
    border-radius: 999px;
    font-size: var(--t-sm);
  }
  .banner { flex-wrap: wrap; }
</style>
