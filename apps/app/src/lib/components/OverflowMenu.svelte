<script lang="ts">
  import { t } from '#lib/i18n';
  import { tick } from 'svelte';
  import { scale } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import Icon, { type IconName } from './Icon.svelte';

  /** A ⋯ button with a small menu of secondary actions (cancel, archive…). Destructive items go in red. */
  let {
    items,
    label = t('common.moreOptions'),
  }: { items: { label: string; icon: IconName; danger?: boolean; disabled?: boolean; onselect: () => void }[]; label?: string } = $props();

  let open = $state(false);
  let root: HTMLElement;
  let trigger: HTMLButtonElement;
  let menu = $state<HTMLElement>();

  async function show(focusLast = false) {
    open = true;
    await tick();
    const choices = menu?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)');
    (focusLast ? choices?.[choices.length - 1] : choices?.[0])?.focus();
  }

  function close(restoreFocus = false) {
    open = false;
    if (restoreFocus) trigger.focus();
  }

  function handleKeys(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const choices = [...(menu?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])];
    if (!choices.length) return;
    const index = choices.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1
      : event.key === 'ArrowDown' ? (index + 1) % choices.length
        : (index - 1 + choices.length) % choices.length;
    choices[next]?.focus();
  }
</script>

<svelte:window onpointerdown={(e) => open && !root.contains(e.target as Node) && (open = false)} />

<div class="overflow" bind:this={root}>
  <button bind:this={trigger} type="button" class="more" aria-label={label} aria-haspopup="menu" aria-expanded={open}
    onclick={() => open ? close() : void show()}
    onkeydown={(event) => {
      if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        event.preventDefault();
        void show(event.key === 'ArrowUp');
      }
    }}>
    <Icon name="more" size={20} />
  </button>
  {#if open}
    <div bind:this={menu} class="menu" role="menu" tabindex="-1" onkeydown={handleKeys}
      transition:scale={{ start: 0.95, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150, easing: cubicOut }}>
      {#each items as it (it.label)}
        <button
          type="button"
          role="menuitem"
          class:danger={it.danger}
          disabled={it.disabled}
          onclick={() => {
            close(true);
            it.onselect();
          }}
        >
          <Icon name={it.icon} size={18} />
          {it.label}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .overflow {
    position: relative;
  }
  .more {
    width: 44px;
    min-height: 44px;
    padding: 0;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: none;
    box-shadow: none;
    color: var(--muted);
  }
  .menu {
    position: absolute;
    z-index: 30;
    top: calc(100% + 0.25rem);
    right: 0;
    min-width: 12rem;
    padding: 0.3rem;
    display: grid;
    border-radius: var(--radius-md);
    background: var(--surface-hi);
    box-shadow: inset 0 0 0 1px var(--line), var(--shadow-pop);
    transform-origin: top right;
  }
  .menu button {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 0.6rem;
    width: 100%;
    min-height: 44px;
    margin: 0;
    padding: 0 0.75rem;
    border-radius: var(--radius-sm);
    text-align: left;
    background: none;
    box-shadow: none;
    color: var(--text);
    white-space: nowrap;
  }
  .menu button:active {
    background: var(--raised);
  }
  .menu button.danger {
    color: var(--danger);
  }
</style>
