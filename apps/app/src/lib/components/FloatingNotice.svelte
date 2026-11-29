<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fly } from 'svelte/transition';
  import { cubicIn, quintOut } from 'svelte/easing';

  // Island style (DR-0037): every notice is a dark capsule at the top; `ms` draws the time left as a thin line.
  let { children, ondismiss, placement = 'top', ms }: {
    children: Snippet;
    ondismiss?: () => void;
    ms?: number;
    placement?: 'top' | 'workout' | 'bottom' | 'update' | 'stacked';
  } = $props();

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
  role="group"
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
  {@render children()}
  {#if ms}<i class="timer" style:animation-duration="{ms}ms"></i>{/if}
</div>

<style>
  .notice {
    position: fixed;
    z-index: 60;
    inset-inline: max(1.5rem, env(safe-area-inset-left)) max(1.5rem, env(safe-area-inset-right));
    top: calc(env(safe-area-inset-top) + 0.75rem);
    width: fit-content;
    max-width: 26rem;
    margin-inline: auto;
    padding: 0.5rem 0.9rem 0.5rem 0.5rem;
    border-radius: var(--radius-dock);
    background: rgb(24 22 21 / 0.92);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    box-shadow: 0 0 0 1px var(--line-strong), 0 14px 30px -10px rgb(0 0 0 / 0.8);
    color: var(--text);
    overflow: hidden;
    overflow-wrap: anywhere;
    touch-action: pan-y;
    transition: translate 180ms ease-out;
  }
  .bottom { z-index: 61; }
  .update { z-index: 40; }
  .stacked { position: relative; inset: auto; width: auto; max-width: none; margin: 0; }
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
  @media (prefers-reduced-motion: reduce) {
    .notice { transition: none; }
    .timer { display: none; }
  }
</style>
