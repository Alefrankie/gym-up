<script lang="ts">
  import { muscle as muscleLabel } from '#lib/labels';
  import { t } from '#lib/i18n';
  import MuscleFigure from './MuscleFigure.svelte';
  import SectionHeader from './SectionHeader.svelte';

  /**
   * Target muscles of a day or program: figure thumb, name and % coverage per muscle, in one horizontal row.
   * `compact`: no heading and the row stays inside its container (for use inside a card). */
  let { muscles, compact = false }: { muscles: Array<{ muscle: string; pct: number }>; compact?: boolean } = $props();
</script>

<section class:compact aria-label={t('workout.targetMuscles')}>
  {#if !compact}<SectionHeader title={t('workout.targetMuscles')} />{/if}
  <!-- The strip scrolls sideways: the keyboard needs to reach it. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <ul tabindex="0" aria-label={t('workout.targetMuscles')}>
    {#each muscles as m (m.muscle)}
      <li>
        <span class="tile"><MuscleFigure primary={m.muscle} size={20} /></span>
        <span class="txt">
          <span class="name">{muscleLabel(m.muscle)}</span>
          <b class:full={m.pct >= 100}>{#if m.pct >= 100}<span class="dot" aria-hidden="true"></span>{/if}{m.pct}%</b>
        </span>
      </li>
    {/each}
  </ul>
</section>

<style>
  .compact ul {
    margin: 0.5rem -2px 0;
    padding: 3px 2px 0.35rem;
  }
  ul {
    list-style: none;
    margin: 0 -1rem;
    /* Room above and below: a scroller clips anything outside it, including the cards' 1px ring. */
    padding: 3px 1rem 0.35rem;
    display: flex;
    gap: 0.5rem;
    overflow-x: auto;
    scrollbar-width: none;
  }
  ul::-webkit-scrollbar {
    display: none;
  }
  li {
    flex: none;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 48px;
    padding: 0.25rem 0.75rem 0.25rem 0.25rem;
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow-card);
  }
  .tile {
    display: grid;
    place-items: center;
    width: 32px;
    height: 40px;
    border-radius: var(--radius-sm);
    background: var(--surface-hi);
    overflow: hidden;
  }
  .txt {
    display: grid;
    line-height: 1.25;
  }
  .name {
    font-size: var(--t-sm);
    font-weight: 500;
  }
  b {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    font-size: var(--t-sm);
    font-weight: 500;
    color: var(--muted);
  }
  b.full {
    color: var(--text);
    font-weight: 700;
  }
  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
  }
</style>
