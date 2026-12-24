<script lang="ts" module>
  /** One choice of a Dropdown. `badge` is a short tag before the label; `sub` a muted line under it. */
  export type DropdownOption<T extends string = string> = {
    value: T;
    label: string;
    sub?: string;
    badge?: string;
  };
</script>

<script lang="ts" generics="T extends string">
  import { onMount, tick, type Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  /**
   * The app's one dropdown list (desplegables, variant A): a list that floats anchored to its trigger.
   * It renders in the top layer (`popover`), so no scroll container, sheet or floating bar clips or covers it,
   * and stays in the DOM where it is used, so it also works inside a modal sheet. It opens below the trigger
   * when it fits, otherwise on the side with more room, stays 8px (plus the safe area) inside the viewport and
   * scrolls inside when taller than the room it has. Arrow keys, Home and End move; Enter or Space pick;
   * Escape and Tab close; focus returns to the trigger. The caller owns the trigger and renders this while open.
   */
  let {
    anchor,
    options,
    selected,
    ariaLabel,
    id,
    lead,
    onpick,
    onclose,
  }: {
    /** The trigger the list floats from. Taps on it are left to the trigger, so it can toggle. */
    anchor: HTMLElement;
    options: DropdownOption<T>[];
    selected?: T;
    ariaLabel?: string;
    /** For the trigger's aria-controls. */
    id?: string;
    /** Custom visual before the label (e.g. a set-type badge); replaces `badge`. */
    lead?: Snippet<[DropdownOption<T>]>;
    onpick: (value: T) => void;
    onclose: () => void;
  } = $props();

  const EDGE = 8;
  const GAP = 6;
  const uid = $props.id();

  let list: HTMLUListElement;
  let active = $state(0);
  let above = $state(false);
  let safe = { top: 0, right: 0, bottom: 0, left: 0 };

  /** The safe-area insets, read from a probe (env() is not readable from script). */
  function insets() {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;'
      + 'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.append(probe);
    const s = getComputedStyle(probe);
    const r = {
      top: parseFloat(s.paddingTop) || 0,
      right: parseFloat(s.paddingRight) || 0,
      bottom: parseFloat(s.paddingBottom) || 0,
      left: parseFloat(s.paddingLeft) || 0,
    };
    probe.remove();
    return r;
  }

  function place() {
    if (!list || !anchor.isConnected) return;
    const r = anchor.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    // The trigger scrolled out of sight: nothing left to anchor to.
    if (r.bottom < 0 || r.top > vh) {
      onclose();
      return;
    }
    const minX = EDGE + safe.left;
    const maxX = vw - EDGE - safe.right;
    const minY = EDGE + safe.top;
    const maxY = vh - EDGE - safe.bottom;

    const width = Math.min(Math.max(r.width, 240), maxX - minX);
    list.style.width = `${width}px`;
    list.style.maxHeight = 'none';
    const natural = list.scrollHeight;
    const below = maxY - (r.bottom + GAP);
    const over = r.top - GAP - minY;
    above = natural > below && over > below;
    const room = Math.max(0, above ? over : below);
    const height = Math.min(natural, room);
    list.style.maxHeight = `${room}px`;
    const top = above ? r.top - GAP - height : r.bottom + GAP;
    list.style.top = `${Math.min(Math.max(top, minY), Math.max(minY, maxY - height))}px`;
    list.style.left = `${Math.min(Math.max(r.left, minX), Math.max(minX, maxX - width))}px`;
  }

  function pick(o: DropdownOption<T>) {
    anchor.focus({ preventScroll: true });
    onpick(o.value);
  }

  function close(refocus: boolean) {
    if (refocus) anchor.focus({ preventScroll: true });
    onclose();
  }

  function keys(e: KeyboardEvent) {
    const last = options.length - 1;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (e.key === 'Tab') close(true);
    else if (e.key === 'ArrowDown') (e.preventDefault(), (active = Math.min(last, active + 1)));
    else if (e.key === 'ArrowUp') (e.preventDefault(), (active = Math.max(0, active - 1)));
    else if (e.key === 'Home') (e.preventDefault(), (active = 0));
    else if (e.key === 'End') (e.preventDefault(), (active = Math.max(0, last)));
    else if ((e.key === 'Enter' || e.key === ' ') && options[active]) (e.preventDefault(), pick(options[active]));
  }

  // Keep the highlighted option in view while arrowing through a long list.
  $effect(() => {
    list?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  });

  onMount(() => {
    active = Math.max(0, options.findIndex((o) => o.value === selected));
    safe = insets();
    try {
      list.showPopover();
    } catch {
      /* No popover support: position: fixed and the z-index still float it. */
    }
    place();
    void tick().then(() => list?.focus({ preventScroll: true }));

    const outside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!list.contains(target) && !anchor.contains(target)) close(false);
    };
    const reflow = (e: Event) => {
      if (!(e.target instanceof Node && list.contains(e.target))) place();
    };
    window.addEventListener('pointerdown', outside, true);
    window.addEventListener('scroll', reflow, true);
    window.addEventListener('resize', reflow);
    window.visualViewport?.addEventListener('resize', reflow);
    return () => {
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('scroll', reflow, true);
      window.removeEventListener('resize', reflow);
      window.visualViewport?.removeEventListener('resize', reflow);
      try {
        list.hidePopover();
      } catch {
        /* Already hidden. */
      }
    };
  });
</script>

<ul
  bind:this={list}
  id={id ?? `${uid}-list`}
  class="dropdown"
  class:above
  popover="manual"
  role="listbox"
  tabindex="-1"
  aria-label={ariaLabel}
  aria-labelledby={ariaLabel ? undefined : anchor.id || undefined}
  aria-activedescendant={options[active] ? `${uid}-o${active}` : undefined}
  onkeydown={keys}
>
  {#each options as o, i (o.value)}
    {@const sel = o.value === selected}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <li
      data-i={i}
      id={`${uid}-o${i}`}
      role="option"
      aria-selected={sel}
      class:sel
      class:hot={i === active}
      onpointerenter={() => (active = i)}
      onclick={(e) => (e.preventDefault(), pick(o))}
    >
      {#if lead}{@render lead(o)}{:else if o.badge}<span class="tag">{o.badge}</span>{/if}
      <span class="text">
        <span class="label">{o.label}</span>
        {#if o.sub}<small>{o.sub}</small>{/if}
      </span>
      {#if sel}<span class="tick"><Icon name="check" size={18} /></span>{/if}
    </li>
  {/each}
</ul>

<style>
  .dropdown {
    position: fixed;
    inset: auto;
    z-index: 80;
    margin: 0;
    padding: 6px;
    display: grid;
    align-content: start;
    gap: 2px;
    overflow-y: auto;
    overscroll-behavior: contain;
    list-style: none;
    border: 0;
    border-radius: var(--radius-lg);
    background: var(--raised);
    box-shadow: var(--shadow-pop);
    color: var(--text);
    transform-origin: top center;
    animation: drop-in 180ms var(--ease) backwards;
  }
  .dropdown.above {
    transform-origin: bottom center;
    animation-name: rise-in;
  }
  .dropdown:focus {
    outline: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 48px;
    padding: 0.35rem 0.625rem;
    border-radius: var(--radius);
    font-size: var(--t-base);
    font-weight: 500;
    cursor: pointer;
    transition: background-color 140ms var(--ease);
  }
  li.hot {
    background: color-mix(in oklab, var(--surface-hi) 55%, transparent);
  }
  li.sel {
    background: var(--surface-hi);
    color: var(--accent-hi);
  }
  .dropdown:focus-visible li.hot {
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .text {
    flex: 1;
    min-width: 0;
    display: grid;
    line-height: 1.25;
  }
  .label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  small {
    color: var(--muted);
    font-size: var(--t-xs);
    font-weight: 400;
  }
  .tag {
    flex: none;
    display: inline-grid;
    place-items: center;
    min-width: 26px;
    height: 26px;
    padding: 0 6px;
    border-radius: 8px;
    background: var(--surface-hi);
    color: var(--muted);
    font-size: var(--t-xs);
    font-weight: 700;
  }
  .tick {
    flex: none;
    display: grid;
    color: var(--accent-hi);
  }
  @keyframes drop-in {
    from {
      opacity: 0;
      transform: translateY(-4px) scale(0.97);
    }
  }
  @keyframes rise-in {
    from {
      opacity: 0;
      transform: translateY(4px) scale(0.97);
    }
  }
  @media (forced-colors: active) {
    .dropdown {
      border: 1px solid CanvasText;
    }
    li.sel,
    .dropdown:focus-visible li.hot {
      outline: 2px solid Highlight;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .dropdown {
      animation: none;
    }
    li {
      transition: none;
    }
  }
</style>
