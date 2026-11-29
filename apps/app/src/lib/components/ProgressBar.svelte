<script lang="ts">
  /**
   * The one linear progress bar (DR-0037): a 4 px pill track with an accent fill. `value` is 0-100;
   * null renders an indeterminate track. Pass `label` when the bar carries meaning on its own.
   */
  let { value, label }: { value: number | null; label?: string } = $props();
  const pct = $derived(value === null ? null : Math.max(0, Math.min(100, value)));
</script>

<span
  class="progress-bar"
  role={label ? 'progressbar' : undefined}
  aria-label={label}
  aria-valuemin={label ? 0 : undefined}
  aria-valuemax={label ? 100 : undefined}
  aria-valuenow={label && pct !== null ? Math.round(pct) : undefined}
  aria-hidden={label ? undefined : 'true'}>
  <span class="fill" class:indeterminate={pct === null} style:width={pct === null ? null : `${pct}%`}></span>
</span>

<style>
  .progress-bar {
    display: block;
    width: 100%;
    height: 4px;
    border-radius: var(--radius-pill);
    background: var(--raised);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--accent);
    transition: width 300ms var(--ease);
  }
  .indeterminate {
    width: 35%;
    animation: slide 1.2s var(--ease) infinite;
  }
  @keyframes slide {
    from { transform: translateX(-100%); }
    to { transform: translateX(300%); }
  }
  @media (prefers-reduced-motion: reduce) {
    .indeterminate { animation: none; width: 100%; opacity: 0.4; }
  }
</style>
