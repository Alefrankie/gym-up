<script lang="ts" module>
  export type NoticeAction = {
    label: string;
    onclick: () => void;
    variant?: 'soft' | 'primary' | 'ghost';
  };
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fly } from 'svelte/transition';
  import { cubicIn, quintOut } from 'svelte/easing';
  import Icon, { type IconName } from './Icon.svelte';

  // Island style (DR-0037): every notice is a dark capsule; `ms` draws the time left as a thin line.
  let {
    title,
    message,
    children,
    actions = [],
    actionsLayout = 'inline',
    icon,
    tone = 'accent',
    role = 'status',
    label,
    placement = 'top',
    ms,
    autoDismiss = false,
    ondismiss,
  }: {
    title?: string;
    message?: string;
    children?: Snippet;
    actions?: NoticeAction[];
    actionsLayout?: 'inline' | 'stacked';
    icon?: IconName;
    tone?: 'accent' | 'ember' | 'danger';
    role?: 'status' | 'alert';
    label?: string;
    placement?: 'top' | 'workout' | 'bottom' | 'update' | 'stacked';
    ms?: number;
    autoDismiss?: boolean;
    ondismiss?: () => void;
  } = $props();

  $effect(() => {
    if (!autoDismiss || !ms || !ondismiss) return;
    const timer = setTimeout(ondismiss, ms);
    return () => clearTimeout(timer);
  });

  let gesture: { id: number; startX: number } | null = null;
  let offset = $state(0);
  let exiting = $state(false);
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function start(event: PointerEvent) {
    if (ondismiss && event.isPrimary && event.button === 0) {
      gesture = { id: event.pointerId, startX: event.clientX };
    }
  }

  function move(event: PointerEvent & { currentTarget: HTMLDivElement }) {
    if (!gesture || gesture.id !== event.pointerId) return;
    offset = event.clientX - gesture.startX;
    if (Math.abs(offset) > 8 && !event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  }

  function reset() {
    gesture = null;
    if (!exiting) offset = 0;
  }

  function end(event: PointerEvent) {
    if (gesture?.id !== event.pointerId) return;
    const dismiss = Math.abs(offset) >= 88;
    if (dismiss && ondismiss) {
      exiting = true;
      gesture = null;
      ondismiss();
    } else reset();
  }
</script>

<div
  class="notice {placement}"
  class:with-icon={Boolean(icon)}
  role="group"
  aria-label={label}
  class:swiping={offset !== 0}
  style:translate="{offset}px 0"
  onpointerdown={start}
  onpointermove={move}
  onpointerup={end}
  onpointercancel={reset}
  onlostpointercapture={(event) => {
    if (event.target === event.currentTarget) reset();
  }}
  onpointerleave={(event) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) reset();
  }}
  in:fly|global={{ y: -16, duration: reducedMotion() ? 0 : 340, easing: quintOut }}
  out:fly|global={{ x: exiting ? Math.sign(offset) * 96 : 0, y: exiting ? 0 : -6, duration: reducedMotion() ? 0 : 220, easing: cubicIn }}
>
  {#if icon}
    <span class="badge {tone}" aria-hidden="true"><Icon name={icon} size={18} /></span>
  {/if}
  <div class="body" class:stacked-layout={actionsLayout === 'stacked' && actions.length > 0}>
    <div class="copy" {role}>
      {#if title}<strong class="title">{title}</strong>{/if}
      {#if message}<span class="message" class:danger={tone === 'danger'}>{message}</span>{/if}
      {@render children?.()}
    </div>
    {#if actions.length > 0}
      <div class="actions" class:stacked-actions={actionsLayout === 'stacked'}>
        {#each actions as action (action.label)}
          <button type="button" class="action {action.variant ?? 'soft'}" onclick={action.onclick}>{action.label}</button>
        {/each}
      </div>
    {/if}
  </div>
  {#if ms}<i class="timer" style:animation-duration="{ms}ms"></i>{/if}
</div>

<style>
  .notice {
    position: fixed;
    z-index: 60;
    inset-inline: max(1rem, env(safe-area-inset-left)) max(1rem, env(safe-area-inset-right));
    top: calc(env(safe-area-inset-top) + 0.75rem);
    width: auto;
    max-width: 26rem;
    min-height: 52px;
    margin-inline: auto;
    padding: 0.625rem 0.9rem;
    border-radius: var(--radius-dock);
    background: rgb(24 22 21 / 0.92);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    box-shadow: 0 0 0 1px var(--line-strong), 0 14px 30px -10px rgb(0 0 0 / 0.8);
    color: var(--text);
    font-size: var(--t-sm);
    font-weight: 500;
    line-height: 1.35;
    overflow: hidden;
    overflow-wrap: anywhere;
    touch-action: pan-y;
    transition: translate 180ms ease-out;
  }
  .notice.with-icon {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 0.7rem;
  }
  .notice:not(.with-icon) {
    display: flex;
    align-items: center;
  }
  .notice:not(.with-icon) > .body {
    width: 100%;
  }
  .body {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem 0.75rem;
    min-width: 0;
  }
  .copy {
    display: grid;
    gap: 0.15rem;
    min-width: 0;
    flex: 1 1 10rem;
  }
  .title {
    color: var(--accent-hi);
    font-size: var(--t-xs);
    font-weight: 600;
    line-height: 1.25;
  }
  .message {
    color: var(--text);
  }
  .message.danger {
    color: var(--danger-ink);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    flex: 0 0 auto;
    gap: 0.35rem;
  }
  .actions.stacked-actions {
    flex-direction: column;
    align-items: stretch;
  }
  .action {
    min-height: 36px;
    padding: 0 0.85rem;
    border-radius: var(--radius-pill);
    box-shadow: none;
    font-size: var(--t-sm);
    font-weight: 600;
    white-space: nowrap;
  }
  .action.soft {
    background: var(--accent-soft);
    color: var(--accent-hi);
  }
  .action.primary {
    width: auto;
    margin-top: 0;
    padding: 0 0.9rem;
    background: var(--accent);
    color: var(--accent-ink);
  }
  .action.ghost {
    padding: 0 0.7rem;
    background: transparent;
    color: var(--muted);
    font-weight: 500;
  }
  .badge {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    border-radius: 50%;
    background: var(--accent-soft);
    color: var(--accent-hi);
  }
  .badge.ember {
    background: color-mix(in srgb, var(--ember) 15%, transparent);
    color: var(--ember);
  }
  .badge.danger {
    background: color-mix(in srgb, var(--danger) 16%, transparent);
    color: var(--danger);
  }
  .bottom { z-index: 61; }
  .update { z-index: 55; }
  .stacked { position: relative; inset: auto; width: 100%; max-width: none; margin: 0; }
  .swiping { transition: none; }
  .timer {
    position: absolute;
    left: 0;
    bottom: 0;
    width: 100%;
    height: 2px;
    background: var(--accent);
    transform-origin: left;
    animation: notice-timer linear forwards;
  }
  @keyframes notice-timer { from { transform: scaleX(1); } to { transform: scaleX(0); } }
  @media (max-width: 560px) {
    .body.stacked-layout {
      flex-direction: column;
      align-items: stretch;
      gap: 0.65rem;
    }
    .body.stacked-layout .copy {
      flex: none;
    }
    .actions.stacked-actions {
      flex-direction: row;
    }
    .actions.stacked-actions .action {
      flex: 1;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .notice { transition: none; }
    .timer { display: none; }
  }
</style>
