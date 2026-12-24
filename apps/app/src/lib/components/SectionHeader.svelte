<script lang="ts">
  import type { Snippet } from 'svelte';

  /**
   * The one section header (DR-0037): an 18px title with an optional muted subtitle under it and an optional action
   * on the right (an IconButton "+" or a short text action). Same margins everywhere; flush when it opens a card.
   */
  let {
    title,
    subtitle,
    id,
    action,
  }: {
    title: string;
    subtitle?: string;
    /** Id of the heading, for `aria-labelledby`. */
    id?: string;
    action?: Snippet;
  } = $props();
</script>

<div class="section-header">
  <div class="text">
    <h2 {id}>{title}</h2>
    {#if subtitle}<p>{subtitle}</p>{/if}
  </div>
  {#if action}<div class="action">{@render action()}</div>{/if}
</div>

<style>
  .section-header {
    display: flex;
    /* Only with very large text: the action goes under the title. */
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 0.75rem;
    min-height: 40px;
    margin: 1.5rem 0 0.625rem;
  }
  /* Opening a card or a sheet: the container's padding is the margin. */
  .section-header:first-child {
    margin-top: 0;
  }
  .text {
    flex: 1 1 5.5rem;
    min-width: 0;
    display: grid;
    gap: 0.15rem;
  }
  h2 {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
  }
  p {
    margin: 0;
    color: var(--muted);
    font-size: var(--t-sm);
  }
  .action {
    flex: none;
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }
  /* A short text action ("+ Add") reads as a link in the accent, on the title's line. */
  .action :global(button.text-action) {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    width: auto;
    min-height: 40px;
    margin: 0;
    padding: 0 0.5rem;
    border: 0;
    background: none;
    box-shadow: none;
    color: var(--accent-hi);
    font-size: var(--t-sm);
    font-weight: 600;
  }
</style>
