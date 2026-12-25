<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '#lib/i18n';

  let {
    title,
    message,
    confirmLabel,
    cancelLabel = t('common.cancel'),
    danger = true,
    onanswer,
  }: { title: string; message: string; confirmLabel: string; cancelLabel?: string; danger?: boolean; onanswer: (ok: boolean) => void } = $props();

  let dialog: HTMLDialogElement;
  let cancelButton: HTMLButtonElement;
  const id = $props.id();
  // Captured before mount so focus returns to whatever asked for confirmation.
  const trigger = typeof document === 'undefined' ? null : document.activeElement;

  onMount(() => {
    const frame = dialog;
    frame.showModal();
    cancelButton.focus({ preventScroll: true });
    return () => {
      if (frame.open) frame.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  });
</script>

<dialog
  bind:this={dialog}
  role="alertdialog"
  aria-modal="true"
  aria-labelledby="{id}-title"
  aria-describedby="{id}-msg"
  oncancel={(event) => { event.preventDefault(); onanswer(false); }}
  onclick={(event) => { if (event.target === dialog) onanswer(false); }}>
  <div class="panel">
    <h2 id="{id}-title">{title}</h2>
    <p id="{id}-msg">{message}</p>
    <div class="actions">
      <button type="button" bind:this={cancelButton} class="ghost" onclick={() => onanswer(false)}>{cancelLabel}</button>
      <button type="button" class:danger class:go={!danger} onclick={() => onanswer(true)}>{confirmLabel}</button>
    </div>
  </div>
</dialog>

<style>
  /* Centred explicitly: some WebViews drop the UA's modal centring. */
  dialog {
    position: fixed;
    inset: 0;
    margin: auto;
    height: fit-content;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--text);
    width: min(24rem, calc(100% - 2rem));
    max-width: none;
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.6);
  }
  .panel {
    padding: 1.25rem;
    border-radius: var(--radius-card);
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line), var(--shadow-pop);
  }
  h2 {
    margin: 0;
    font-size: var(--t-lg, 1.125rem);
  }
  p {
    margin: 0.5rem 0 1.25rem;
    color: var(--muted);
    font-size: var(--t-sm);
    overflow-wrap: anywhere;
  }
  /* Two equal buttons side by side: long labels wrap inside their own button instead of pushing the other. */
  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }
  button {
    min-height: 48px;
    margin: 0;
    padding: 0.5rem 0.75rem;
    border-radius: var(--radius-pill);
    font-weight: 600;
    text-align: center;
    line-height: 1.2;
  }
  .danger {
    background: var(--danger);
    color: var(--on-danger);
  }
  .go {
    background: var(--accent);
    color: var(--accent-ink);
  }
  @media (prefers-reduced-motion: no-preference) {
    dialog[open] .panel {
      animation: pop 160ms var(--ease, ease-out);
    }
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: scale(0.96);
    }
  }
</style>
