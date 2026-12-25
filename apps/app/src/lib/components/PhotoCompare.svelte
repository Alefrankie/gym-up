<script lang="ts">
  import type { PhotoDto } from '@gym-up/contracts';
  import { fade } from 'svelte/transition';
  import { t, tn } from '#lib/i18n';
  import { inOrder, timeApart } from '#lib/photo-pair';
  import Overlay from './Overlay.svelte';

  /** Two progress photos side by side, whole and at the same size. Opens with the first and the last one. */
  let {
    photos,
    urls,
    date,
    onclose,
  }: {
    /** Two or more. */
    photos: PhotoDto[];
    /** Object URL of each photo that has loaded, by id. */
    urls: Record<string, string>;
    date: (iso: string) => string;
    onclose: () => void;
  } = $props();

  const all = $derived(inOrder(photos));
  // svelte-ignore state_referenced_locally
  let pair = $state.raw([all[0]!, all.at(-1)!]);
  /** The one the next tap in the strip replaces. */
  // svelte-ignore state_referenced_locally
  let marked = $state(all[0]!.id);
  const apart = $derived(timeApart(pair[0]!.photoDate, pair[1]!.photoDate));
  const canSwap = $derived(all.length > 2);

  function choose(p: PhotoDto) {
    if (!pair.some((x) => x.id === p.id)) pair = inOrder([p, ...pair.filter((x) => x.id !== marked)]);
    marked = p.id;
  }
</script>

{#snippet picture(p: PhotoDto, side: string)}
  <span class="frame">
    {#key p.id}{#if urls[p.id]}<img in:fade={{ duration: 200 }} src={urls[p.id]} alt={t('photos.photoOf', { date: date(p.photoDate) })} />{/if}{/key}
  </span>
  <span class="side">{side}</span>
  <span class="when">{date(p.photoDate)}</span>
{/snippet}

<Overlay title={t('photos.compareTitle')} {onclose}>
  <div class="pair">
    {#each pair as p, i (i)}
      {@const side = t(i === 0 ? 'photos.before' : 'photos.after')}
      {#if canSwap}
        <button type="button" class="shot" aria-pressed={marked === p.id} onclick={() => (marked = p.id)}>{@render picture(p, side)}</button>
      {:else}
        <div class="shot">{@render picture(p, side)}</div>
      {/if}
    {/each}
  </div>
  {#if apart}<p class="apart" aria-live="polite">{tn(`photos.apart.${apart.unit}`, apart.n)}</p>{/if}

  {#if canSwap}
    <p class="muted hint" id="swap-hint">{t('photos.swapHint')}</p>
    <div class="strip" role="group" aria-labelledby="swap-hint">
      {#each all as p (p.id)}
        <button type="button" class="mini" aria-pressed={pair.some((x) => x.id === p.id)} aria-label={t('photos.photoOf', { date: date(p.photoDate) })} onclick={() => choose(p)}>
          {#if urls[p.id]}<img src={urls[p.id]} alt="" />{/if}
        </button>
      {/each}
    </div>
  {/if}
</Overlay>

<style>
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }
  .shot {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 0.15rem;
    min-width: 0;
    padding: 0;
    background: none;
    box-shadow: none;
    color: var(--text);
    text-align: center;
    white-space: normal;
  }
  .frame {
    display: block;
    width: 100%;
    aspect-ratio: 3 / 4;
    margin-bottom: 0.4rem;
    overflow: hidden;
    border: 2px solid transparent;
    border-radius: var(--radius-md);
    background: var(--surface);
  }
  .shot[aria-pressed='true'] .frame {
    border-color: var(--accent);
  }
  /* Whole, never cropped: a cut waist or shoulder would change the comparison. */
  .frame img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .side {
    font-size: var(--t-base);
    font-weight: 600;
  }
  .when {
    color: var(--muted);
    font-size: var(--t-sm);
    font-weight: 400;
  }
  .apart {
    margin: 1rem 0 0;
    font-size: var(--t-lg);
    font-weight: 600;
    text-align: center;
  }
  .hint {
    margin: 1.5rem 0 0.5rem;
    font-size: var(--t-sm);
  }
  .strip {
    display: flex;
    gap: 0.4rem;
    margin: 0 -1rem;
    padding: 0.25rem 1rem;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .mini {
    flex: 0 0 4rem;
    aspect-ratio: 3 / 4;
    padding: 0;
    overflow: hidden;
    border: 2px solid transparent;
    border-radius: var(--radius-sm);
    background: var(--surface);
  }
  .mini[aria-pressed='true'] {
    border-color: var(--accent);
  }
  .mini img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
