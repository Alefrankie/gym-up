<script lang="ts" module>
  import type { IconName } from './Icon.svelte';

  /** One action of an ActionSheet. */
  export type ActionItem = {
    label: string;
    icon: IconName;
    danger?: boolean;
    disabled?: boolean;
    /** A link instead of a button (e.g. Settings); the sheet closes as it navigates. */
    href?: string;
    /** Radio-style menus: the item whose `value` equals the sheet's `selected` is checked. */
    value?: string;
    /** Ask in the sheet before running: `title` asks (defaults to the label), `message` explains what is lost. */
    confirm?: { title?: string; message: string; confirmLabel: string };
    onselect?: () => void;
  };

  /** What the menu acts on, shown above the actions (e.g. the live workout and its progress). */
  export type ActionContext = {
    title: string;
    done: number;
    total: number;
    /** One muted line, e.g. "12 de 23 series · 34 min". */
    detail?: string;
  };
</script>

<script lang="ts">
  import { t } from '#lib/i18n';
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import ProgressRing from './ProgressRing.svelte';
  import Sheet from './Sheet.svelte';

  /**
   * The app's one action menu (DR-0037, menu-acciones C + A-confirm): a bottom sheet with an optional context
   * header, then plain rows (icon + label, hairline separators), destructive ones last and in red. An action with
   * `confirm` replaces the rows with its question, a full-width danger button and "Volver", so no second dialog opens.
   * Arrow keys (wrapping), Home and End move between actions; Escape, the scrim or a swipe close it
   * and focus returns to whatever opened it.
   */
  let {
    title,
    items,
    selected,
    header,
    context,
    onclose,
  }: {
    title: string;
    items: ActionItem[];
    /** Makes the items radio-style (role=menuitemradio); the item with this `value` is checked. */
    selected?: string;
    /** Shown above the actions, e.g. the person's identity in the profile menu. */
    header?: Snippet;
    /** What the actions act on: a small progress ring, its name and a detail line. */
    context?: ActionContext;
    onclose: () => void;
  } = $props();

  let asking = $state<ActionItem | null>(null);
  let list = $state<HTMLElement>();

  // Destructive actions last, whatever order the screen passed.
  const ordered = $derived([...items.filter((i) => !i.danger), ...items.filter((i) => i.danger)]);
  const radio = $derived(selected !== undefined);
  const initial = $derived(
    (radio ? ordered.find((i) => !i.disabled && i.value === selected) : undefined) ?? ordered.find((i) => !i.disabled),
  );

  function choose(item: ActionItem) {
    if (item.confirm) {
      asking = item;
      return;
    }
    onclose();
    item.onselect?.();
  }

  function confirmed() {
    const item = asking;
    onclose();
    item?.onselect?.();
  }

  function keys(event: KeyboardEvent) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const entries = [...(list?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? [])];
    if (!entries.length) return;
    const i = entries.indexOf(document.activeElement as HTMLElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? entries.length - 1
      : event.key === 'ArrowDown' ? (i + 1) % entries.length : (i - 1 + entries.length) % entries.length;
    entries[next]?.focus();
  }
</script>

<Sheet title={asking ? (asking.confirm?.title ?? asking.label) : title} {onclose}>
  {#if asking}
    <div class="ask">
      <p>{asking.confirm?.message}</p>
      <div class="choices">
        <button type="button" class="go" class:danger={asking.danger} onclick={confirmed}>{asking.confirm?.confirmLabel}</button>
        <button type="button" class="back" data-sheet-initial-focus onclick={() => (asking = null)}>{t('common.back')}</button>
      </div>
    </div>
  {:else}
    {#if header}{@render header()}{/if}
    {#if context}
      <div class="context">
        <ProgressRing value={context.total ? context.done / context.total : 0} size={44} stroke={4} aria-hidden="true">
          <span class="ctx-num">{context.done}</span>
        </ProgressRing>
        <span class="ctx-text">
          <strong>{context.title}</strong>
          {#if context.detail}<small>{context.detail}</small>{/if}
        </span>
      </div>
    {/if}
    <ul class="actions" role="menu" aria-label={title} tabindex="-1" bind:this={list} onkeydown={keys}>
      {#each ordered as it (it.label)}
        {@const checked = radio && it.value === selected}
        <li role="none">
          {#if it.href && !it.disabled}
            <a role="menuitem" href={it.href} class:danger={it.danger} data-sheet-initial-focus={it === initial ? '' : undefined}
              onclick={() => { onclose(); it.onselect?.(); }}>
              <Icon name={it.icon} size={20} />
              <span class="grow">{it.label}</span>
            </a>
          {:else}
            <button type="button" role={radio ? 'menuitemradio' : 'menuitem'} aria-checked={radio ? checked : undefined}
              class:danger={it.danger} disabled={it.disabled} data-sheet-initial-focus={it === initial ? '' : undefined}
              onclick={() => choose(it)}>
              <Icon name={it.icon} size={20} />
              <span class="grow">{it.label}</span>
              {#if checked}<Icon name="check" size={18} />{/if}
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</Sheet>

<style>
  .context {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 0.5rem;
    padding: 0.75rem;
    border-radius: var(--radius-lg);
    background: var(--surface-hi);
  }
  .ctx-num {
    font-size: var(--t-xs);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .ctx-text {
    min-width: 0;
    display: grid;
    line-height: 1.3;
  }
  .ctx-text strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ctx-text small {
    color: var(--muted);
    font-size: var(--t-sm);
  }
  .actions {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .actions li + li {
    border-top: 1px solid var(--line);
  }
  .actions a,
  .actions button {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    min-height: 56px;
    margin: 0;
    padding: 0 0.25rem;
    border-radius: 0;
    background: none;
    box-shadow: none;
    color: var(--text);
    font-weight: 500;
    text-align: left;
    text-decoration: none;
  }
  .actions a:active,
  .actions button:active {
    background: var(--surface-hi);
  }
  .actions :global(svg) {
    color: var(--muted);
  }
  .actions .danger,
  .actions .danger :global(svg) {
    color: var(--danger);
  }
  .ask p {
    margin: 0 0 1.25rem;
    color: var(--muted);
    line-height: 1.4;
  }
  .choices {
    display: grid;
    gap: 0.5rem;
  }
  .choices button {
    width: 100%;
    min-height: 56px;
    margin: 0;
    border-radius: var(--radius-pill);
    font-weight: 600;
  }
  .go {
    background: var(--accent);
    color: var(--accent-ink);
  }
  .go.danger {
    background: var(--danger);
    color: var(--on-danger);
  }
  .back {
    background: var(--surface-hi);
    color: var(--text);
  }
</style>
