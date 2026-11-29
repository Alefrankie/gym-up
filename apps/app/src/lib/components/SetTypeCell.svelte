<script lang="ts">
  import type { SetType } from '@gym-up/contracts';
  import { scale } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { tick, type Snippet } from 'svelte';
  import { SET_TYPES, setTypeOf } from '#lib/set-types';
  import { t } from '#lib/i18n';
  import Icon from './Icon.svelte';
  import SetTypeBadge from './SetTypeBadge.svelte';

  /**
   * The set-number cell of a set row: shows the number (or C/D/F) and opens a menu to change the kind of set.
   * With `onactivate` (the live workout) a tap runs that action instead, and the menu opens from a long press,
   * a secondary click, Shift+F10 or the Menu key.
   */
  let {
    n,
    type,
    disabled = false,
    onpick,
    onactivate,
    label,
    triggerClass = '',
    children,
  }: {
    n: number;
    type: SetType | undefined;
    disabled?: boolean;
    onpick: (type: SetType) => void;
    onactivate?: () => void;
    label?: string;
    triggerClass?: string;
    children?: Snippet;
  } = $props();

  const LONG_PRESS_MS = 450;
  let press: { x: number; y: number; timer: ReturnType<typeof setTimeout> } | null = null;
  let suppressClick = false;

  function pressStart(event: PointerEvent) {
    if (!onactivate || disabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
    press = { x: event.clientX, y: event.clientY, timer: setTimeout(() => {
      press = null;
      suppressClick = true;
      navigator.vibrate?.(10);
      void show();
    }, LONG_PRESS_MS) };
  }
  function pressMove(event: PointerEvent) {
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8) pressEnd();
  }
  function pressEnd() {
    if (press) clearTimeout(press.timer);
    press = null;
  }

  let open = $state(false);
  let up = $state(false);
  let root: HTMLElement;
  let trigger: HTMLButtonElement;
  let menu = $state<HTMLElement>();
  const st = $derived(setTypeOf(type));

  function pick(v: SetType) {
    open = false;
    trigger.focus();
    if (v !== st.value) onpick(v);
  }

  async function show() {
    // Open upward when the floating bottom bars (rest timer, next exercise) would cover the menu.
    const below = window.innerHeight - trigger.getBoundingClientRect().bottom;
    up = below < 320 && trigger.getBoundingClientRect().top > below;
    open = true;
    await tick();
    menu?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
  }

  function keys(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      open = false;
      trigger.focus();
      return;
    }
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const entries = [...(menu?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])];
    if (!entries.length) return;
    const current = entries.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? entries.length - 1
      : event.key === 'ArrowDown' ? (current + 1) % entries.length
        : (current - 1 + entries.length) % entries.length;
    entries[next]?.focus();
  }
</script>

<svelte:window onpointerdown={(e) => open && !root.contains(e.target as Node) && (open = false)} />

<div class="cell" bind:this={root}>
  <button
    bind:this={trigger}
    type="button"
    class="{triggerClass || 'n'} st-{st.value}"
    {disabled}
    aria-haspopup={onactivate ? undefined : 'menu'}
    aria-expanded={open}
    aria-label={label ?? t('sets.changeType', { n, type: st.label })}
    class:custom={!!onactivate}
    data-nodrag={onactivate ? '' : undefined}
    onpointerdown={pressStart}
    onpointermove={pressMove}
    onpointerup={pressEnd}
    onpointercancel={pressEnd}
    oncontextmenu={(event) => {
      if (!onactivate || disabled) return;
      event.preventDefault();
      pressEnd();
      void show();
    }}
    onclick={() => {
      if (suppressClick) { suppressClick = false; return; }
      if (onactivate) { if (open) open = false; else onactivate(); return; }
      if (open) open = false; else void show();
    }}
    onkeydown={(event) => {
      if (onactivate && !open && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
        event.preventDefault();
        void show();
        return;
      }
      if (!onactivate && !open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        event.preventDefault();
        void show();
      }
    }}
  >{#if children}{@render children()}{:else}{st.short || n}{/if}</button>
  {#if open}
    <div bind:this={menu} class="menu" class:up role="menu" tabindex="-1" onkeydown={keys}
      transition:scale={{ start: 0.96, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160, easing: cubicOut }}>
      {#each SET_TYPES as o (o.value)}
        <button type="button" role="menuitemradio" aria-checked={o.value === st.value} class:sel={o.value === st.value} onclick={() => pick(o.value)}>
          <SetTypeBadge type={o.value} {n} size="md" />
          <span class="text"><strong>{o.label}</strong><small>{o.hint}</small></span>
          {#if o.value === st.value}<Icon name="check" size={16} />{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .cell {
    position: relative;
  }
  .custom {
    -webkit-touch-callout: none;
    user-select: none;
    touch-action: manipulation;
  }
  .n {
    width: 100%;
    min-height: 48px;
    padding: 0;
    background: var(--surface);
    font-weight: 600;
    color: var(--muted);
  }
  .menu {
    position: absolute;
    /* Above the floating rest timer and save/next bars. */
    z-index: 60;
    top: calc(100% + 0.35rem);
    left: 0;
    width: 15.5rem;
    padding: 0.3rem;
    display: grid;
    gap: 0.1rem;
    border-radius: var(--radius);
    background: var(--surface-hi);
    box-shadow: var(--shadow-pop);
    transform-origin: top left;
  }
  .menu.up {
    top: auto;
    bottom: calc(100% + 0.35rem);
    transform-origin: bottom left;
  }
  .menu button {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 44px;
    padding: 0.35rem 0.5rem;
    background: none;
    box-shadow: none;
    text-align: left;
    color: var(--text);
  }
  .menu button.sel,
  .menu button:active {
    background: var(--raised);
  }
  .text {
    flex: 1;
    display: grid;
    line-height: 1.25;
  }
  .text strong {
    font-size: var(--t-base);
    font-weight: 550;
  }
  .text small {
    color: var(--muted);
    font-size: var(--t-xs);
  }
</style>
