<script lang="ts">
  import { t } from '#lib/i18n';
  import { onMount } from 'svelte';
  import FloatingNotice from './FloatingNotice.svelte';

  let { message, onundo, ondismiss }: { message: string; onundo: () => void; ondismiss: () => void } = $props();

  onMount(() => {
    const timer = setTimeout(ondismiss, 5000);
    return () => clearTimeout(timer);
  });
</script>

<FloatingNotice placement="bottom" ms={5000} {ondismiss}>
  <div class="content">
    <span role="status">{message}</span>
    <button type="button" onclick={onundo}>{t('common.undo')}</button>
  </div>
</FloatingNotice>

<style>
  .content {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.65rem;
    font-weight: 600;
    line-height: 1.3;
  }
  .content { padding-left: 0.4rem; font-weight: 500; }
  button {
    min-height: 36px;
    padding: 0 0.85rem;
    border-radius: 999px;
    background: var(--accent-soft);
    box-shadow: none;
    color: var(--accent-hi);
  }
</style>
