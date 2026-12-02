<script lang="ts" module>
  /** True when the pointer is over the trash shown while something is held (a generous circle around it). */
  export function overTrash(el: HTMLElement | undefined, x: number, y: number) {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) < r.width * 0.9;
  }
</script>

<script lang="ts">
  import { t } from '#lib/i18n';
  import { fly } from 'svelte/transition';
  import { quintOut } from 'svelte/easing';
  import Icon from './Icon.svelte';

  /** The round trash at the bottom while an exercise is held: dropping on it removes the exercise. */
  let { over = false, el = $bindable() }: { over?: boolean; el?: HTMLElement } = $props();
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
</script>

<div
  bind:this={el}
  class="trash"
  class:over
  role="img"
  aria-label={t('plan.delete')}
  transition:fly={{ y: 24, duration: reduced() ? 0 : 220, easing: quintOut }}
>
  <Icon name="trash" size={28} />
</div>

<style>
  .trash {
    position: fixed; /* a drop target shown only while dragging, not an action bar */
    z-index: 55;
    left: 50%;
    bottom: calc(env(safe-area-inset-bottom) + 1.75rem);
    width: 72px;
    height: 72px;
    margin-left: -36px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    color: var(--danger-ink);
    background: var(--danger-surface);
    box-shadow: inset 0 0 0 1.5px var(--danger-edge), 0 14px 30px -10px rgb(0 0 0 / 0.8);
    pointer-events: none;
    transition: transform 160ms var(--ease), background 160ms var(--ease);
  }
  .over {
    transform: scale(1.18);
    color: var(--on-danger);
    background: var(--danger);
  }
</style>
