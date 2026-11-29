<script lang="ts">
  import { t } from '#lib/i18n';

  /**
   * Loading placeholder shaped like the content it stands in for, so nothing jumps when data arrives.
   * - `list`: rows with a tile, two lines and a trailing value (history, exercises, routines).
   * - `card`: full-width blocks (program cards, progress charts).
   * The busy state is announced to assistive technology; no visible "Loading…" text.
   */
  let {
    variant = 'list',
    rows = 5,
    tile = 48,
    height = 64,
    label = t('common.loading'),
  }: { variant?: 'list' | 'card'; rows?: number; tile?: number; height?: number; label?: string } = $props();
</script>

<div class="skeleton" role="status" aria-busy="true" aria-label={label}>
  {#each Array.from({ length: rows }, (_, i) => i) as i (i)}
    {#if variant === 'list'}
      <div class="row" style:min-height={`${height}px`}>
        <span class="bone tile" style:width={`${tile}px`} style:height={`${Math.min(tile + 8, height)}px`}></span>
        <span class="lines">
          <span class="bone line" style:width={`${55 + ((i * 17) % 30)}%`}></span>
          <span class="bone line short"></span>
        </span>
        <span class="bone value"></span>
      </div>
    {:else}
      <div class="bone block" style:height={`${height}px`}></div>
    {/if}
  {/each}
</div>

<style>
  .skeleton {
    display: grid;
    gap: 0.5rem;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }
  .lines {
    flex: 1;
    display: grid;
    gap: 0.45rem;
  }
  .bone {
    display: block;
    border-radius: 6px;
    background: var(--surface-hi);
  }
  .tile {
    flex: none;
    border-radius: var(--radius);
  }
  .line {
    height: 0.85rem;
  }
  .line.short {
    width: 35%;
    height: 0.7rem;
  }
  .value {
    flex: none;
    width: 2.5rem;
    height: 1.25rem;
  }
  .block {
    border-radius: var(--radius-card);
  }
  @media (prefers-reduced-motion: no-preference) {
    .bone {
      animation: breathe 1.4s ease-in-out infinite;
    }
  }
  @keyframes breathe {
    50% {
      opacity: 0.55;
    }
  }
</style>
