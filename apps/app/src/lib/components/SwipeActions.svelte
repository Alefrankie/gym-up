<script lang="ts" module>
  /** Width of the revealed strip of round buttons, so the row or card can stop open beside it. */
  export const revealWidth = (count: number) => count * 60 + 12;
</script>

<script lang="ts">
  import { t } from '#lib/i18n';
  import Icon from './Icon.svelte';

  /**
   * The round buttons behind a row or card swiped slowly and let go (Android notification style):
   * they sit on the side the face moved away from.
   */
  let { side, onreplace, onlast, onremove }: { side: 'left' | 'right'; onreplace?: () => void; onlast?: () => void; onremove?: () => void } = $props();
</script>

<div class="acts {side}" data-nodrag>
  {#if onreplace}
    <button type="button" class="circ replace" aria-label={t('plan.replace')} onclick={onreplace}><Icon name="swap" size={20} /></button>
  {/if}
  {#if onlast}
    <button type="button" class="circ" aria-label={t('workout.moveLast')} onclick={onlast}><Icon name="down" size={20} /></button>
  {/if}
  {#if onremove}
    <button type="button" class="circ remove" aria-label={t('plan.delete')} onclick={onremove}><Icon name="trash" size={20} /></button>
  {/if}
</div>

<style>
  .acts {
    position: absolute;
    top: 0;
    bottom: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0 0.375rem;
  }
  .right { right: 0; }
  .left { left: 0; flex-direction: row-reverse; }
  .circ {
    width: 52px;
    height: 52px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    color: var(--text);
    background: var(--raised);
    box-shadow: inset 0 0 0 1px var(--line-strong);
  }
  .replace {
    color: var(--accent-hi);
    background: var(--accent-soft);
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.45);
  }
  .remove {
    color: var(--danger-ink);
    background: var(--danger-surface);
    box-shadow: inset 0 0 0 1px var(--danger-edge);
  }
  .circ:active { transform: scale(0.94); }
</style>
