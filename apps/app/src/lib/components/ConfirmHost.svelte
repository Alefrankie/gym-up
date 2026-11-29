<script lang="ts">
  import { t } from '#lib/i18n';
  import { confirmState, answerConfirm } from '#lib/confirm.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
</script>

{#if confirmState.current}
  {@const req = confirmState.current}
  {#key req}
    <ConfirmDialog
      title={req.title ?? t('common.confirmTitle')}
      message={req.message}
      confirmLabel={req.confirmLabel ?? t('common.confirm')}
      danger={req.danger ?? true}
      onanswer={answerConfirm}
    />
  {/key}
{/if}
