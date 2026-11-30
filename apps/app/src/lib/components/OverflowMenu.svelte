<script lang="ts">
  import { t } from '#lib/i18n';
  import Icon, { type IconName } from './Icon.svelte';
  import Sheet from './Sheet.svelte';

  /**
   * A ⋯ button that opens its secondary actions (cancel, archive…) in a bottom sheet (DR-0037).
   * An action with `confirm` asks in the same sheet before running: no second dialog on top.
   * Destructive actions go last and in red.
   */
  type Item = {
    label: string;
    icon: IconName;
    danger?: boolean;
    disabled?: boolean;
    /** Ask in the sheet before running; `message` explains what is lost. */
    confirm?: { message: string; confirmLabel: string };
    onselect: () => void;
  };
  let { items, label = t('common.moreOptions'), title }: { items: Item[]; label?: string; title?: string } = $props();

  let open = $state(false);
  let asking = $state<Item | null>(null);
  let trigger: HTMLButtonElement;

  // Destructive actions last, whatever order the screen passed.
  const ordered = $derived([...items.filter((i) => !i.danger), ...items.filter((i) => i.danger)]);

  function close() {
    open = false;
    asking = null;
    trigger?.focus({ preventScroll: true });
  }

  function choose(item: Item) {
    if (item.confirm) {
      asking = item;
      return;
    }
    close();
    item.onselect();
  }

  function confirmed() {
    const item = asking;
    close();
    item?.onselect();
  }
</script>

<button bind:this={trigger} type="button" class="more" aria-label={label} aria-haspopup="dialog" aria-expanded={open} onclick={() => (open = true)}>
  <Icon name="more" size={20} />
</button>

{#if open}
  <Sheet title={asking ? asking.label : (title ?? label)} onclose={close}>
    {#if asking}
      <div class="ask">
        <p>{asking.confirm?.message}</p>
        <div class="choices">
          <button type="button" class="go" class:danger={asking.danger} onclick={confirmed}>{asking.confirm?.confirmLabel}</button>
          <button type="button" class="back" data-sheet-initial-focus onclick={() => (asking = null)}>{t('common.cancel')}</button>
        </div>
      </div>
    {:else}
      <ul class="list actions">
        {#each ordered as it (it.label)}
          <li>
            <button type="button" class:danger={it.danger} disabled={it.disabled} onclick={() => choose(it)}>
              <Icon name={it.icon} size={20} />
              <span class="grow">{it.label}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </Sheet>
{/if}

<style>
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
  .actions button {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    min-height: 56px;
    margin: 0;
    padding: 0 1rem;
    border-radius: 0;
    background: none;
    box-shadow: none;
    color: var(--text);
    font-weight: 500;
    text-align: left;
  }
  .actions button:active {
    background: var(--surface-hi);
  }
  .actions button.danger {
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
