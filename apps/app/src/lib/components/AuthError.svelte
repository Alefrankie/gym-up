<script lang="ts">
  import { slide } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import Icon from './Icon.svelte';

  let { message, element = $bindable() }: {
    message: string | null;
    element?: HTMLParagraphElement;
  } = $props();
</script>

{#if message}
  <div class="error-slot" transition:slide={{ duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220, easing: cubicOut }}>
    <p bind:this={element} class="error auth-error" role="alert">
      <Icon name="alert" size={18} />
      <span>{message}</span>
    </p>
  </div>
{/if}

<style>
  .error-slot {
    padding-top: 0.95rem;
  }
  .auth-error {
    display: flex;
    gap: 0.55rem;
    align-items: flex-start;
    margin: 0;
    padding: 0.7rem 0.85rem;
    border: 1px solid var(--danger-edge);
    border-radius: var(--radius-field);
    background: var(--danger-surface);
    color: var(--danger-ink);
    font-size: var(--t-sm);
    font-weight: 500;
    line-height: 1.4;
  }
  .auth-error :global(svg) {
    flex: none;
    margin-top: 0.12rem;
    color: var(--danger);
  }
</style>
