<script lang="ts">
  let { label, pendingLabel, busy }: { label: string; pendingLabel: string; busy: boolean } = $props();
</script>

<button class="primary submit" type="submit" form="auth" aria-disabled={busy} aria-busy={busy}
  aria-label={busy ? pendingLabel : undefined}>
  <span class:concealed={busy}>{label}</span>
  {#if busy}<span class="progress" aria-hidden="true"></span>{/if}
</button>

<style>
  .submit {
    display: grid;
    place-items: center;
  }
  .submit > span {
    grid-area: 1 / 1;
  }
  .submit .concealed {
    visibility: hidden;
  }
  .submit[aria-busy='true'] {
    cursor: progress;
    background: var(--accent);
    transform: none;
  }
  .progress {
    width: 1.125rem;
    height: 1.125rem;
    border: 2px solid currentColor;
    border-inline-end-color: transparent;
    border-radius: 50%;
    animation: spin 700ms linear infinite;
  }
  @keyframes spin {
    to { transform: rotate(1turn); }
  }
  @media (prefers-reduced-motion: reduce) {
    .progress { animation: none; }
  }
</style>
