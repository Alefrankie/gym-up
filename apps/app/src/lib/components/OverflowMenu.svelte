<script lang="ts">
  import { t } from '#lib/i18n';
  import ActionSheet, { type ActionContext, type ActionItem } from './ActionSheet.svelte';
  import Icon from './Icon.svelte';

  /** A ⋯ button that opens its secondary actions (cancel, archive…) in an ActionSheet (DR-0037). */
  let {
    items,
    label = t('common.moreOptions'),
    title,
    context,
  }: { items: ActionItem[]; label?: string; title?: string; context?: ActionContext } = $props();

  let open = $state(false);
</script>

<button type="button" class="more" aria-label={label} aria-haspopup="menu" aria-expanded={open} onclick={() => (open = true)}>
  <Icon name="more" size={20} />
</button>

{#if open}
  <ActionSheet title={title ?? label} {items} {context} onclose={() => (open = false)} />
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
</style>
