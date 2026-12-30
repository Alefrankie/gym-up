<script lang="ts" generics="T">
  import { t } from '#lib/i18n';
  import { onMount, tick, type Snippet } from 'svelte';
  import { flip } from 'svelte/animate';
  import { cubicOut } from 'svelte/easing';
  import { askConfirm } from '#lib/confirm.svelte';
  import ActionSheet, { type ActionItem } from './ActionSheet.svelte';
  import DropTrash, { overTrash } from './DropTrash.svelte';
  import SwipeActions, { revealWidth } from './SwipeActions.svelte';

  let {
    items,
    key,
    row,
    onreorder,
    onremove,
    removeConfirm,
    onduplicate,
    onreplace,
    onlast,
    canRemove,
    reorderable = true,
    disabled = false,
    help,
    label,
    description,
    grouped = false,
    onlead,
    leading = $bindable(false),
  }: {
    items: T[];
    key: (item: T) => string;
    /** The third argument opens the row's Replace/Delete sheet; the row draws its own ⋮ button with it. */
    row: Snippet<[T, number, (() => void) | undefined]>;
    onreorder: (items: T[]) => void;
    /** A row flung either way, dropped on the trash while held, or its round trash button. */
    onremove?: (item: T) => void;
    /** Rows whose removal must be confirmed: asked inside the ⋯ sheet, or in a dialog after a swipe. */
    removeConfirm?: (item: T) => { message: string; confirmLabel: string } | undefined;
    /** Clones the row inside the ⋯ sheet. */
    onduplicate?: (item: T) => void;
    /** The round swap button left behind a row swiped slowly and let go. */
    onreplace?: (item: T) => void;
    /** The round "to the end" button: the row goes behind all the others. */
    onlast?: (item: T) => void;
    /** Rows that may be swiped away; all of them when omitted. */
    canRemove?: (item: T) => boolean;
    /** False for lists that only swipe (no hold-and-drag to reorder). */
    reorderable?: boolean;
    disabled?: boolean;
    /** Makes the swipe actions discoverable: a one-time peek of the first row, a ⋯ menu per row and its
     *  text as the list's screen-reader description. `id` keys what is remembered on this device. */
    help?: { id: string; text: string };
    /** Names a row in its ⋯ sheet title. */
    label?: (item: T) => string;
    /** How the list's gestures work, for screen readers only (help copy is never shown on screen). */
    description?: string;
    /** One grouped block with hairline dividers (the global `.list` look) instead of a card per row. */
    grouped?: boolean;
    /** Dropping a row above the list's top edge hands it to the slot before the list (e.g. the "next" card). */
    onlead?: (item: T) => void;
    /** True while a dragged row is over that slot, so the screen can highlight it. */
    leading?: boolean;
  } = $props();
  const uid = $props.id();

  // The ⋯ sheet lives outside the rows: a row's transform would trap a fixed-position sheet inside it.
  let menuFor = $state<T | null>(null);
  const menuItems = (item: T): ActionItem[] => [
    ...(onduplicate ? [{ label: t('programs.duplicateDay'), icon: 'plus' as const, onselect: () => onduplicate(item) }] : []),
    ...(onreplace ? [{ label: t('plan.replace'), icon: 'swap' as const, onselect: () => onreplace(item) }] : []),
    ...(onlast ? [{ label: t('workout.moveLast'), icon: 'down' as const, onselect: () => onlast(item) }] : []),
    ...(removable(item)
      ? [{ label: t('plan.delete'), icon: 'trash' as const, danger: true, confirm: removeConfirm?.(item), onselect: () => onremove?.(item) }]
      : []),
  ];

  /** A swipe has no sheet to ask in, so a removal that needs confirming asks in the app dialog. */
  async function swipeRemove(item: T) {
    const confirm = removeConfirm?.(item);
    if (confirm && !await askConfirm(confirm)) return;
    onremove?.(item);
  }

  const removable = (item: T) => !!onremove && (!canRemove || canRemove(item));
  const actionable = $derived(!disabled && (!!onremove || !!onreplace));
  const remembered = (name: string) => {
    try {
      return localStorage.getItem(`gymup.swipe.${name}.${help?.id}`) === '1';
    } catch {
      return false;
    }
  };
  const remember = (name: string) => {
    try {
      localStorage.setItem(`gymup.swipe.${name}.${help?.id}`, '1');
    } catch {
      /* storage unavailable: the hint just shows again next time */
    }
  };
  const describe = $derived(help && actionable ? help.text : description);

  // The peek: the first row slides open on its own, once per device, to show there is something underneath.
  let peekKey = $state<string | null>(null);
  let peekX = $state(0);
  // Plain flag and timers on purpose: the effect re-runs while the peek moves the row, which must not cancel it.
  let peekStarted = false;
  const peekTimers: ReturnType<typeof setTimeout>[] = [];
  onMount(() => () => peekTimers.forEach(clearTimeout));
  $effect(() => {
    if (peekStarted || !help || !actionable || !items.length || remembered('peek')) return;
    peekStarted = true;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const first = items[0]!;
    const steps: [number, number][] = [
      [600, -reveal(first)],
      [1700, 0],
    ];
    remember('peek');
    for (const [at, x] of steps) peekTimers.push(setTimeout(() => ((peekKey = key(first)), (peekX = x)), at));
    peekTimers.push(setTimeout(() => (peekKey = null), 2000));
  });

  const HOLD_MS = 380;
  const SLOP = 9;
  /** Let go past this, slowly, and the row stays open on its round buttons. */
  const OPEN = 48;
  /** A flick faster than this (px/ms) over at least FLING_MIN px removes the row, as on Android notifications. */
  const FLING_V = 0.5;
  const FLING_MIN = 40;
  const reveal = (item: T) => revealWidth((onreplace ? 1 : 0) + (onlast ? 1 : 0) + (removable(item) ? 1 : 0));

  // A row swiped slowly and let go stays open on its buttons; a flung row slides out before it is removed.
  let openKey = $state<string | null>(null);
  let openX = $state(0);
  let flungKey = $state<string | null>(null);
  let flungX = $state(0);
  let trashEl = $state<HTMLElement>();
  let overT = $state(false);
  const close = () => ((openKey = null), (openX = 0));
  // While a removable row is held, the trash waits at the bottom to take it.
  const trashShown = $derived.by(() => {
    const held = dragKey ? items.find((i) => key(i) === dragKey) : undefined;
    return !!held && removable(held);
  });

  // A tap anywhere outside the open row closes it.
  $effect(() => {
    if (!openKey) return;
    const k = openKey;
    const away = (e: PointerEvent) => {
      if (!rowEls.get(k)?.contains(e.target as Node)) close();
    };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  });

  async function fling(item: T, dir: number) {
    const k = key(item);
    flungKey = k;
    flungX = dir * (rowEls.get(k)?.offsetWidth ?? 400) * 1.1;
    navigator.vibrate?.(14);
    await new Promise((r) => setTimeout(r, 200));
    await swipeRemove(item);
    flungKey = null;
    flungX = 0;
  }

  let list: HTMLUListElement;
  const rowEls = new Map<string, HTMLElement>();

  // `working` is the order shown while a row is being dragged; outside a drag the rows follow `items`.
  let working = $state<T[]>([]);
  let dragKey = $state<string | null>(null);
  let dragY = $state(0);
  let swipeKey = $state<string | null>(null);
  let swipeX = $state(0);
  let suppressClick = false;

  type Gesture = { key: string; x0: number; y0: number; mode: 'wait' | 'swipe' | 'drag' | 'none'; grab: number; lx: number; lt: number; vx: number; timer?: ReturnType<typeof setTimeout>; el?: HTMLElement; pointer?: number };
  let g: Gesture | null = null;

  const shown = $derived(dragKey ? working : items);
  const find = (k: string) => items.find((i) => key(i) === k);

  // Touch scrolling must be blocked while a row is held or swiped; Svelte's own handlers are passive, so this one is manual.
  onMount(() => {
    const block = (e: TouchEvent) => {
      if (g && (g.mode === 'drag' || g.mode === 'swipe')) e.preventDefault();
    };
    list.addEventListener('touchmove', block, { passive: false });
    return () => list.removeEventListener('touchmove', block);
  });

  function reset() {
    if (g?.timer) clearTimeout(g.timer);
    g = null;
    dragKey = null;
    dragY = 0;
    swipeKey = null;
    swipeX = 0;
    leading = false;
    overT = false;
  }

  function down(e: PointerEvent, item: T) {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if ((e.target as Element).closest('[data-nodrag]')) return;
    const k = key(item);
    // The open row is grabbed where it rests: the swipe continues from its open offset.
    const from = openKey === k ? openX : 0;
    if (openKey && openKey !== k) close();
    g = { key: k, x0: e.clientX - from, y0: e.clientY, mode: 'wait', grab: 0, lx: e.clientX, lt: e.timeStamp, vx: 0, el: e.currentTarget as HTMLElement, pointer: e.pointerId };
    const startY = e.clientY;
    if (reorderable) g.timer = setTimeout(() => startDrag(k, startY), HOLD_MS);
  }

  // The pointer is captured only once a drag or swipe really starts. Capturing it on press would
  // retarget the click to the row, so the link or button under the finger would never get it.
  function capture() {
    if (!g?.el || g.pointer === undefined) return;
    try {
      g.el.setPointerCapture(g.pointer);
    } catch {
      /* not an active pointer (synthetic event): the gesture still works through the element's own events */
    }
  }

  function startDrag(k: string, clientY: number) {
    if (!g || g.key !== k || g.mode !== 'wait') return;
    const el = rowEls.get(k);
    if (!el) return;
    g.mode = 'drag';
    capture();
    g.grab = clientY - el.getBoundingClientRect().top;
    working = [...items];
    dragKey = k;
    dragY = 0;
    navigator.vibrate?.(18);
  }

  async function move(e: PointerEvent) {
    if (!g) return;
    const dx = e.clientX - g.x0;
    const dy = e.clientY - g.y0;
    const dt = e.timeStamp - g.lt;
    if (dt > 0) g.vx = 0.6 * ((e.clientX - g.lx) / dt) + 0.4 * g.vx;
    g.lx = e.clientX;
    g.lt = e.timeStamp;
    if (g.mode === 'wait' && Math.hypot(dx, dy) > SLOP) {
      clearTimeout(g.timer);
      const item = find(g.key);
      if (Math.abs(dx) > Math.abs(dy) * 1.2 && item && (removable(item) || onreplace)) {
        g.mode = 'swipe';
        capture();
        if (openKey === g.key) openKey = null;
        swipeKey = g.key;
      } else {
        g.mode = 'none'; // a vertical scroll: leave it to the browser
      }
    }
    if (g.mode === 'swipe') {
      const item = find(g.key);
      // Without a removal the row only opens: it stops a little past its buttons.
      const max = item && removable(item) ? Infinity : reveal(item!) * 1.2;
      swipeX = Math.max(-max, Math.min(max, dx));
    } else if (g.mode === 'drag' && dragKey) {
      const held = find(dragKey);
      const over = !!held && removable(held) && overTrash(trashEl, e.clientX, e.clientY);
      if (over !== overT) navigator.vibrate?.(10);
      overT = over;
      const el = rowEls.get(dragKey);
      if (!el) return;
      const rel = e.clientY - list.getBoundingClientRect().top;
      dragY = rel - g.grab - el.offsetTop;
      leading = !!onlead && rel < -12;
      const center = rel - g.grab + el.offsetHeight / 2;
      const others = working.filter((i) => key(i) !== dragKey);
      const target = others.filter((i) => {
        const o = rowEls.get(key(i));
        return o ? o.offsetTop + o.offsetHeight / 2 < center : false;
      }).length;
      const current = working.findIndex((i) => key(i) === dragKey);
      if (target !== current) {
        const [moved] = working.splice(current, 1);
        working.splice(target, 0, moved!);
        navigator.vibrate?.(8);
        await tick(); // the row moved in the layout: recompute its offset so it does not jump
        const after = rowEls.get(dragKey ?? '');
        if (after) dragY = rel - g.grab - after.offsetTop;
      }
    }
  }

  function up() {
    if (!g) return;
    const { mode, key: k, vx } = g;
    if (mode === 'swipe') {
      const item = find(k);
      const x = swipeX;
      const width = rowEls.get(k)?.offsetWidth ?? 400;
      suppressClick = true;
      reset();
      const flung = !!item && removable(item) && ((Math.abs(vx) > FLING_V && Math.abs(x) > FLING_MIN && Math.sign(vx) === Math.sign(x)) || Math.abs(x) > width * 0.55);
      if (flung) {
        if (help) remember('used');
        void fling(item!, Math.sign(x));
      } else if (item && Math.abs(x) > OPEN) {
        openKey = k;
        openX = Math.sign(x) * reveal(item);
      }
    } else if (mode === 'drag' && overT) {
      const item = find(k);
      suppressClick = true;
      reset();
      navigator.vibrate?.(14);
      if (item) void swipeRemove(item);
    } else if (mode === 'drag' && leading && onlead) {
      const item = find(k);
      suppressClick = true;
      leading = false;
      reset();
      navigator.vibrate?.(14);
      if (item) onlead(item);
    } else if (mode === 'drag') {
      const next = working;
      const changed = next.some((i, n) => key(i) !== key(items[n]!));
      suppressClick = true;
      reset();
      if (changed) onreorder([...next]);
    } else {
      reset();
    }
    if (suppressClick) setTimeout(() => (suppressClick = false), 0);
  }
</script>

<ul bind:this={list} class="sortable" class:grouped aria-describedby={describe ? `${uid}-desc` : undefined}>
  {#each shown as item, i (key(item))}
    {@const k = key(item)}
    {@const x = flungKey === k ? flungX : swipeKey === k ? swipeX : openKey === k ? openX : peekKey === k ? peekX : 0}
    <li
      bind:this={() => rowEls.get(k) ?? null, (el) => (el ? rowEls.set(k, el) : rowEls.delete(k))}
      animate:flip={{ duration: dragKey === k ? 0 : 240, easing: cubicOut }}
      class:dragging={dragKey === k}
      class:swiping={swipeKey === k}
      class:flung={flungKey === k}
      onpointerdown={(e) => down(e, item)}
      onpointermove={move}
      onpointerup={up}
      onpointercancel={reset}
      onclickcapture={(e) => suppressClick && (e.stopPropagation(), e.preventDefault())}
      oncontextmenu={(e) => e.preventDefault()}
      ondragstart={(e) => e.preventDefault()}
    >
      {#if x !== 0 && flungKey !== k}
        <SwipeActions
          side={x < 0 ? 'right' : 'left'}
          onreplace={onreplace ? () => (close(), onreplace(item)) : undefined}
          onlast={onlast ? () => (close(), onlast(item)) : undefined}
          onremove={removable(item) ? () => (close(), void swipeRemove(item)) : undefined}
        />
      {/if}
      <div
        class="face"
        style:transform={dragKey === k ? `translateY(${dragY}px) scale(1.02)` : x ? `translateX(${x}px)` : undefined}
      >
        {@render row(item, i, help && actionable ? () => (menuFor = item) : undefined)}
      </div>
    </li>
  {/each}
</ul>
{#if describe}
  <p id={`${uid}-desc`} class="sr-only">{describe}</p>
{/if}
{#if trashShown}
  <DropTrash bind:el={trashEl} over={overT} />
{/if}
{#if menuFor}
  <ActionSheet title={label?.(menuFor) ?? t('common.moreOptions')} items={menuItems(menuFor)} onclose={() => (menuFor = null)} />
{/if}

<style>
  .sortable {
    position: relative;
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.5rem;
  }
  li {
    position: relative;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  /* Rows that are links (workout exercises): a long press must hold the row, not start the browser's link drag. */
  li :global(a) {
    -webkit-user-drag: none;
    -webkit-touch-callout: none;
  }
  .face {
    position: relative;
    will-change: transform;
    transition: transform 280ms var(--ease);
  }
  li.swiping .face,
  li.dragging .face {
    transition: none;
  }
  /* A menu opened inside a row (set type) must sit above the rows below it. */
  li:focus-within {
    z-index: 6;
  }
  li.dragging {
    z-index: 5;
  }
  li.dragging .face {
    border-radius: var(--radius);
    box-shadow: var(--shadow-pop);
  }
  /* A flung row slides out and fades before it is removed. */
  li.flung .face {
    opacity: 0;
    transition: transform 200ms var(--ease), opacity 200ms var(--ease);
  }
  /* Grouped: one block, rows split by hairlines. The ring is drawn above the opaque rows. */
  .grouped {
    gap: 0;
    border-radius: var(--radius-card);
    background: var(--surface);
  }
  .grouped::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px var(--line);
    pointer-events: none;
  }
  .grouped li + li {
    border-top: 1px solid var(--line);
  }
  .grouped .face {
    background: var(--surface);
  }
  .grouped li:first-child .face {
    border-top-left-radius: var(--radius-card);
    border-top-right-radius: var(--radius-card);
  }
  .grouped li:last-child .face {
    border-bottom-left-radius: var(--radius-card);
    border-bottom-right-radius: var(--radius-card);
  }
  .grouped li.dragging .face {
    border-radius: var(--radius);
  }
</style>
