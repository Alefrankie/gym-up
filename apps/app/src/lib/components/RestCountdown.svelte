<script lang="ts">
  import { restTimer } from '#lib/offline/rest.svelte';
  import { t } from '#lib/i18n';
  import TimerLine from './TimerLine.svelte';

  /** `inline`: the thin line under the set just done (exercise screen, DR-0037). */
  let { inline = false }: { inline?: boolean } = $props();
</script>

{#if restTimer.seconds > 0}
  <TimerLine label={t('workout.rest')} time={restTimer.label} part={restTimer.progress} card={!inline}>
    <button type="button" onclick={() => restTimer.adjust(-15)} aria-label="-15 s">−15</button>
    <button type="button" onclick={() => restTimer.adjust(15)} aria-label="+15 s">+15</button>
    <button type="button" onclick={() => restTimer.skip()}>{t('workout.skip')}</button>
  </TimerLine>
{/if}
