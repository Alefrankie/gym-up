<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { fly } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import Icon, { type IconName } from './Icon.svelte';

  /**
   * The one floating bottom action of a screen (DR-0037): a full-width pill over a soft fade, inside the page column,
   * above the safe area (and above the dock with `dock`). It keeps the same room at the end of the page so the last
   * content can scroll clear of it.
   *
   * - `label` + `href` or `onclick`: the primary button; `icon` leads it, `trailingIcon` closes it. `busy` disables it.
   * - `variant`: `primary` (accent) for the screen's own action, `neutral` for moving on, `contrast` (white) for saving.
   * - `secondary`: a small muted text action under the primary (buttons or links).
   * - `before` / `after`: compact controls beside the primary on the same row (e.g. back, like).
   * - `children`: replaces the primary entirely (e.g. the saved check of SaveBar).
   */
  let {
    label,
    icon,
    trailingIcon,
    href,
    onclick,
    variant = 'primary',
    disabled = false,
    busy = false,
    dock = false,
    layer = 20,
    secondary,
    before,
    after,
    children,
  }: {
    label?: string;
    icon?: IconName;
    trailingIcon?: IconName;
    href?: string;
    onclick?: () => void;
    variant?: 'primary' | 'neutral' | 'contrast';
    disabled?: boolean;
    busy?: boolean;
    /** The page shows the bottom dock (AppNav): sit above it. */
    dock?: boolean;
    /** Stacking order; editors over full-screen layers raise it. */
    layer?: number;
    secondary?: Snippet;
    before?: Snippet;
    after?: Snippet;
    children?: Snippet;
  } = $props();

  let height = $state(0);
  // Rendered after mount so the bar slides in once when it appears (a local transition would not run inside a parent block).
  let shown = $state(false);
  onMount(() => (shown = true));
  // Svelte transitions run in JS, so the global reduced-motion CSS rule does not reach them.
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
</script>

{#snippet content()}
  {#if icon}<Icon name={icon} size={18} />{/if}
  <span>{label}</span>
  {#if trailingIcon}<Icon name={trailingIcon} size={18} />{/if}
{/snippet}

<!-- The bar floats over the page: this keeps the same room at the end so the last content can scroll clear of it. -->
<div class="action-room" style:height={`${height}px`} aria-hidden="true"></div>
{#if shown}
<div class="action-bar" class:dock style:z-index={layer} bind:offsetHeight={height} in:fly={{ y: 24, duration: reduced ? 0 : 220, easing: cubicOut }}>
  <div class="inner">
    <div class="row">
      {@render before?.()}
      {#if children}
        {@render children()}
      {:else if href && !disabled && !busy}
        <a class="action {variant}" {href}>{@render content()}</a>
      {:else}
        <button type="button" class="action {variant}" disabled={disabled || busy} aria-busy={busy} {onclick}>{@render content()}</button>
      {/if}
      {@render after?.()}
    </div>
    {#if secondary}<div class="secondary">{@render secondary()}</div>{/if}
  </div>
</div>
{/if}

<style>
  .action-room {
    flex: none;
  }
  .action-bar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 1.25rem 1rem calc(0.875rem + env(safe-area-inset-bottom));
    /* A soft fade so list content does not show through behind the button. */
    background: linear-gradient(180deg, transparent, var(--bg) 45%);
    pointer-events: none;
  }
  /* Over the dock (AppNav: 64px tall, 0.875rem off the bottom): the bar ends where the dock begins. */
  .action-bar.dock {
    bottom: calc(0.875rem + 64px + env(safe-area-inset-bottom));
    padding-bottom: 0.625rem;
  }
  /* The dock stands at the side here (AppNav). */
  @media (orientation: landscape) and (max-height: 500px) and (min-width: 720px) {
    .action-bar.dock {
      bottom: 0;
      padding-bottom: calc(0.875rem + env(safe-area-inset-bottom));
    }
  }
  .inner {
    display: grid;
    /* A long word in large text wraps the button, never pushes it off the screen. */
    grid-template-columns: minmax(0, 1fr);
    gap: 0.25rem;
    max-width: 32rem;
    margin: 0 auto;
    pointer-events: auto;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .row > :global(*) {
    flex: none;
  }
  .row > .action,
  .row > :global(.action-fill) {
    flex: 1;
    min-width: 0;
  }
  .action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    width: 100%;
    min-height: 56px;
    margin: 0;
    padding: 0 min(1.25rem, 5vw);
    border: 0;
    border-radius: var(--radius-pill);
    font-size: var(--t-base);
    font-weight: 600;
    text-decoration: none;
    box-shadow: none;
    transition:
      background-color 160ms var(--ease),
      transform 140ms var(--ease);
  }
  .action:active:not(:disabled) {
    transform: scale(0.98);
  }
  .action.primary {
    background: var(--accent);
    color: var(--accent-ink);
  }
  .action.primary:active:not(:disabled) {
    background: var(--accent-hi);
  }
  .action.neutral {
    background: var(--surface-hi);
    box-shadow: inset 0 0 0 1px var(--line);
    color: var(--text);
  }
  .action.neutral:active:not(:disabled) {
    background: var(--raised);
  }
  /* White, not orange: saving must never look like the screen's own action. */
  .action.contrast {
    background: var(--text);
    color: var(--bg);
  }
  .action.contrast:active:not(:disabled) {
    background: var(--press-contrast);
  }
  .secondary {
    display: flex;
    justify-content: center;
    gap: 0.5rem;
  }
  .secondary > :global(:is(a, button)) {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    width: auto;
    min-height: 40px;
    margin: 0;
    padding: 0 0.75rem;
    border-radius: var(--radius-pill);
    background: none;
    box-shadow: none;
    color: var(--muted);
    font-size: var(--t-sm);
    font-weight: 500;
    text-decoration: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .action {
      transition: none;
    }
  }
</style>
