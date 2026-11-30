<script lang="ts">
  import type { SetType } from '@gym-up/contracts';
  import type { Snippet } from 'svelte';
  import { SET_TYPES, setTypeOf } from '#lib/set-types';
  import { t } from '#lib/i18n';
  import Dropdown from './Dropdown.svelte';
  import SetTypeBadge from './SetTypeBadge.svelte';

  /**
   * The set-number cell of a set row: shows the number (or C/D/F) and opens the app's Dropdown to change the
   * kind of set. With `onactivate` (the live workout) a tap runs that action instead, and the list opens from
   * a long press, a secondary click, Shift+F10 or the Menu key.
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
      open = true;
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
  let trigger = $state<HTMLButtonElement>();
  const st = $derived(setTypeOf(type));
  const options = $derived(SET_TYPES.map((o) => ({ value: o.value, label: o.label, sub: o.hint })));

  function pick(v: SetType) {
    open = false;
    if (v !== st.value) onpick(v);
  }
</script>

<div class="cell">
<button
  bind:this={trigger}
  type="button"
  class="{triggerClass || 'n'} st-{st.value}"
  {disabled}
  aria-haspopup={onactivate ? undefined : 'listbox'}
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
    open = true;
  }}
  onclick={() => {
    if (suppressClick) { suppressClick = false; return; }
    if (onactivate) { if (open) open = false; else onactivate(); return; }
    open = !open;
  }}
  onkeydown={(event) => {
    if (onactivate && !open && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
      event.preventDefault();
      open = true;
      return;
    }
    if (!onactivate && !open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      open = true;
    }
  }}
>{#if children}{@render children()}{:else}{st.short || n}{/if}</button>
{#if open && trigger}
  <Dropdown anchor={trigger} {options} selected={st.value} ariaLabel={t('sets.changeType', { n, type: st.label })} onpick={pick} onclose={() => (open = false)}>
    {#snippet lead(o)}<SetTypeBadge type={o.value} {n} size="md" />{/snippet}
  </Dropdown>
{/if}
</div>

<style>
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
</style>
