<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '#lib/i18n';

  let {
    title,
    message,
    confirmLabel,
    danger = true,
    onanswer,
  }: { title: string; message: string; confirmLabel: string; danger?: boolean; onanswer: (ok: boolean) => void } = $props();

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
      <button type="button" bind:this={cancelButton} class="ghost" onclick={() => onanswer(false)}>{t('common.cancel')}</button>
      <button type="button" class:danger onclick={() => onanswer(true)}>{confirmLabel}</button>
    </div>
  </div>
</dialog>

<style>
  dialog {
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
    border-radius: 1rem;
    background: var(--surface, var(--bg));
    border: 1px solid var(--line, rgb(255 255 255 / 0.1));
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
  .actions {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
  }
  button {
    min-height: 44px;
    margin: 0;
  }
  .danger {
    background: var(--danger);
    color: var(--on-danger);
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
