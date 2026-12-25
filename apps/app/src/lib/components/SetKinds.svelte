<script lang="ts">
  import type { SetType } from '@gym-up/contracts';
  import { setTypeOf } from '#lib/set-types';
  import SetTypeBadge from './SetTypeBadge.svelte';

  /** How many warm-ups, drop sets and sets to failure there are: the badge of each kind with its count. Draws nothing with none. */
  let { warmup = 0, drop = 0, failure = 0 }: { warmup?: number; drop?: number; failure?: number } = $props();
  const kinds = $derived(([['warmup', warmup], ['drop', drop], ['failure', failure]] as [SetType, number][]).filter(([, n]) => n > 0));
</script>

{#if kinds.length}
  <span class="kinds">
    {#each kinds as [type, n] (type)}<span class="kind" role="img" aria-label="{setTypeOf(type).label}: {n}"><SetTypeBadge {type} />{n}</span>{/each}
  </span>
{/if}

<style>
  .kinds {
    display: inline-flex;
    gap: 0.2rem;
    vertical-align: middle;
  }
  .kind {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.04rem 0.35rem 0.04rem 0.12rem;
    border-radius: 6px;
    background: var(--surface-hi);
    font-size: var(--t-xs);
    font-weight: 500;
    line-height: 1.2;
  }
</style>
