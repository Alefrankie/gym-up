<script lang="ts">
  import { page } from '$app/state';
  import { t } from '#lib/i18n';
  import ActionBar from '#lib/components/ActionBar.svelte';

  /** A wrong address, or a screen that could not load (no signal, or a new version just went out). */
  const missing = $derived(page.status === 404);
</script>

<svelte:head><title>{t(missing ? 'error.missingTitle' : 'error.loadTitle')} · Gym Up</title></svelte:head>

<main>
  <h1>{t(missing ? 'error.missingTitle' : 'error.loadTitle')}</h1>
  <p class="muted">{t(missing ? 'error.missingBody' : 'error.loadBody')}</p>
</main>

{#if missing}
  <ActionBar label={t('workout.backHome')} href="/" />
{:else}
  <ActionBar label={t('common.retry')} onclick={() => location.reload()}>
    {#snippet secondary()}<a href="/">{t('workout.backHome')}</a>{/snippet}
  </ActionBar>
{/if}
