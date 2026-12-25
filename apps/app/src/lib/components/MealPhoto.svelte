<script lang="ts">
  import { onDestroy } from 'svelte';
  import { fade } from 'svelte/transition';
  import { fetchBlob } from '#lib/api/binary';
  import { t } from '#lib/i18n';
  import { whenNear } from '#lib/near';
  import Icon from './Icon.svelte';

  /** The photo a meal was logged with, small, at the start of its row. Loads near the view; a tap opens it. */
  let { id, name, onopen }: { id: string; name: string; onopen: (url: string) => void } = $props();

  let url = $state<string>();
  let gone = false;

  async function load() {
    try {
      const blob = await fetchBlob(`/nutrition/entries/${id}/photo`);
      if (!gone) url = URL.createObjectURL(blob);
    } catch {
      // Without a connection the row keeps its icon.
    }
  }

  onDestroy(() => {
    gone = true;
    if (url) URL.revokeObjectURL(url);
  });
</script>

{#if url}
  <button type="button" aria-label={t('nutrition.openPhoto', { name })} onclick={() => url && onopen(url)}>
    <img src={url} alt="" in:fade={{ duration: 200 }} />
  </button>
{:else}
  <span class="blank" {@attach (el) => whenNear(el, load)}><Icon name="utensils" size={18} /></span>
{/if}

<style>
  button,
  .blank {
    flex: none;
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    min-height: 0;
    padding: 0;
    overflow: hidden;
    border-radius: var(--radius-sm);
    background: var(--surface-hi);
    color: var(--muted);
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
