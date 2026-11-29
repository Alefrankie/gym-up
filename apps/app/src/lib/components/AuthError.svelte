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
      <Icon name="alert" size={20} /> {message}
    </p>
  </div>
{/if}

<style>
  .error-slot {
    padding-top: 1.1rem;
  }
  .auth-error {
    display: flex;
    gap: 0.5rem;
    align-items: flex-start;
    margin: 0;
    padding: 0.65rem 0.75rem;
    border: 1px solid var(--danger-edge);
    border-radius: var(--radius-sm);
    background: var(--danger-surface);
    color: var(--danger-ink);
  }
  .error :global(svg) {
    flex: none;
    margin-top: 0.1rem;
    color: var(--danger);
  }
</style>
