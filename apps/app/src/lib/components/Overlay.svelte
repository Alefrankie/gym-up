<script lang="ts" module>
  // Overlays can stack (an exercise, then how to do it): each one owns one history entry at its depth.
  let open = 0;
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { onDestroy, onMount } from 'svelte';
  import { fly } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { pushState } from '$app/navigation';
  import { page } from '$app/state';
  import { t } from '#lib/i18n';
  import Icon from './Icon.svelte';

  /**
   * A full screen over the current one with a back button. It takes a history entry, so the
   * system back gesture closes it and lands on the screen underneath instead of leaving the page.
   */
  let {
    title,
    hideTitle = false,
    onclose,
    zIndex = 45,
    trailing,
    children,
  }: { title: string; /** The content shows the name itself (e.g. an exercise header): keep it for screen readers only. */ hideTitle?: boolean; onclose: () => void; zIndex?: number; trailing?: Snippet; children: Snippet } = $props();

  const depth = ++open;
  let closed = false;
  let shown = false;
  let dialog: HTMLDialogElement;
  let backButton: HTMLButtonElement;

  onMount(() => {
    const trigger = document.activeElement;
    const frame = dialog;
    pushState('', { overlay: depth });
    frame.showModal();
    backButton.focus({ preventScroll: true });
    return () => {
      if (frame.open) frame.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  });

  function keepTabInside(event: KeyboardEvent) {
    if (event.key !== 'Tab') return;
    const controls = [...dialog.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]',
    )].filter((element) => element.tabIndex >= 0 && !element.matches(':disabled')
      && !element.closest('[inert]') && element.getClientRects().length
      && getComputedStyle(element).visibility === 'visible');
    const boundary = event.shiftKey ? controls[0] : controls.at(-1);
    if (document.activeElement !== boundary) return;
    event.preventDefault();
    (event.shiftKey ? controls.at(-1) : controls[0])?.focus();
  }

  // Back (gesture, button or Escape) pops our entry: the state underneath has a lower depth.
  $effect(() => {
    const current = (page.state as { overlay?: number }).overlay ?? 0;
    if (current >= depth) shown = true;
    else if (shown && !closed) {
      closed = true;
      onclose();
    }
  });

  onDestroy(() => {
    open--;
    // Closed by the page itself (e.g. after an action): drop the entry we pushed.
    if (!closed && ((page.state as { overlay?: number }).overlay ?? 0) >= depth) {
      closed = true;
      history.back();
    }
  });

  const back = () => history.back();
</script>

<dialog bind:this={dialog} class="screen" style:z-index={zIndex} aria-label={title}
  onkeydown={(event) => { event.stopPropagation(); keepTabInside(event); }}
  oncancel={(event) => { event.preventDefault(); event.stopPropagation(); if (depth === open) back(); }}
  transition:fly|global={{ x: 40, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260, easing: cubicOut }}>
  <header>
    <button bind:this={backButton} type="button" class="round" aria-label={t('common.back')} onclick={back}><Icon name="left" size={20} /></button>
    <h1 class:sr-only={hideTitle}>{title}</h1>
    {#if trailing}{@render trailing()}{:else}<span></span>{/if}
  </header>
  <div class="body">
    {@render children()}
  </div>
</dialog>

<style>
  .screen {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    margin: 0;
    border: 0;
    color: var(--text);
    overflow-y: auto;
    background: var(--bg);
    padding: calc(env(safe-area-inset-top) + 0.5rem) 1rem calc(6rem + env(safe-area-inset-bottom));
  }
  header {
    display: grid;
    grid-template-columns: 44px 1fr 44px;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }
  h1 {
    margin: 0;
    /* With very large text on a narrow phone the title stops growing instead of being cut. */
    font-size: min(var(--t-lg), 9vw);
    text-align: center;
    text-wrap: balance;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
  }
  .round {
    display: grid;
    place-items: center;
    width: 44px;
    min-height: 44px;
    padding: 0;
    border-radius: 50%;
    background: var(--surface);
  }
  .body {
    max-width: 34rem;
    margin: 0 auto;
  }
</style>
