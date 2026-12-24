<script lang="ts">
  import { t } from '#lib/i18n';
  import { nudge } from '#lib/nudge.svelte';
  import { reloadScreen } from '#lib/reload-screen';

  /**
   * What went wrong, in the reader's words. With `retry` (the screen has nothing to show without its data) it is a
   * card with a way to try again, and it tries by itself when the connection comes back; without it, one line. That line sits at the top of the screen,
   * so when the reader is further down (they deleted a row, saved from the bottom bar) it also shows as a notice.
   */
  let {
    message,
    retry = false,
    onretry = reloadScreen,
  }: { message: string; retry?: boolean; /** Defaults to opening the screen again. */ onretry?: () => void } = $props();

  let line = $state<HTMLParagraphElement>();
  $effect(() => {
    if (!line || !message) return;
    const { top, bottom } = line.getBoundingClientRect();
    if (bottom <= 0 || top >= innerHeight) nudge.show(message, 6000, 'error');
  });
</script>

<svelte:window ononline={() => retry && onretry()} />

{#if retry}
  <section class="card" role="alert">
    <p>{message}</p>
    <button type="button" onclick={() => onretry()}>{t('common.retry')}</button>
  </section>
{:else}
  <p bind:this={line} class="error" role="alert">{message}</p>
{/if}

<style>
  section {
    display: grid;
    justify-items: center;
    gap: 1rem;
    margin: 1rem 0;
    padding: 1.5rem 1rem;
    text-align: center;
  }
  /* Inside a card it is part of it, not a second frame. */
  :global(.card) section {
    padding: 0.5rem 0;
    background: none;
    border: 0;
    box-shadow: none;
  }
  p {
    margin: 0;
    max-width: 22rem;
    text-wrap: balance;
  }
</style>
