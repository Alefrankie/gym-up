<script lang="ts">
  import { restTimer } from '#lib/offline/rest.svelte';
  import { t } from '#lib/i18n';

  /** `inline`: the thin line under the set just done (exercise screen, DR-0037). */
  let { inline = false }: { inline?: boolean } = $props();
</script>

<!-- One look everywhere (DR-0037): label, time, quiet text controls and a thin line that empties. -->
{#if restTimer.seconds > 0}
  <div class="inline-rest" class:card={!inline} role="timer" aria-label={`${t('workout.rest')} ${restTimer.label}`} style:--left={restTimer.progress}>
    <span class="il">{t('workout.rest')}</span>
    <strong class="it">{restTimer.label}</strong>
    <span class="ic">
      <button type="button" onclick={() => restTimer.adjust(-15)} aria-label="-15 s">−15</button>
      <button type="button" onclick={() => restTimer.adjust(15)} aria-label="+15 s">+15</button>
      <button type="button" onclick={() => restTimer.skip()}>{t('workout.skip')}</button>
    </span>
    <span class="ib" aria-hidden="true"></span>
  </div>
{/if}

<style>
  .inline-rest {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 40px;
    padding-bottom: 0.4rem;
  }
  .il {
    color: var(--muted);
    font-size: var(--t-xs);
    font-weight: 500;
  }
  .it {
    color: var(--accent-hi);
    font-size: 1.0625rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .ic {
    display: flex;
    gap: 0.25rem;
    margin-left: auto;
  }
  .ic button {
    min-height: 36px;
    min-width: 44px;
    padding: 0 0.4rem;
    background: none;
    box-shadow: none;
    color: var(--muted);
    font-size: var(--t-sm);
    font-weight: 500;
  }
  .ib {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 2px;
    border-radius: 1px;
    background: rgb(255 255 255 / 0.07);
    overflow: hidden;
  }
  .ib::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--accent);
    transform: scaleX(var(--left));
    transform-origin: left;
    transition: transform 0.25s linear;
  }
  .inline-rest.card {
    padding: 0.55rem 0.9rem 0.85rem;
    border-radius: var(--radius-lg);
    background: color-mix(in oklab, var(--accent) 9%, var(--surface));
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.3);
    overflow: hidden;
  }
  .card .ib {
    left: 0.9rem;
    right: 0.9rem;
    bottom: 0.55rem;
  }
  .card .it {
    font-size: 1.375rem;
  }
</style>
