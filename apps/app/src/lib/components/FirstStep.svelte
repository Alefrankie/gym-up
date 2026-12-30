<script lang="ts">
  import Icon from '#lib/components/Icon.svelte';
  import type { ComponentProps } from 'svelte';

  /** A screen with nothing in it yet: what will show here, and the one way to start. */
  let { icon, title, text, href, action, onclick }: {
    icon: ComponentProps<typeof Icon>['name'];
    title: string;
    text: string;
    /** Left out when the way to start is already on screen. */
    href?: string;
    action?: string;
    onclick?: () => void;
  } = $props();
</script>

<section class="card first">
  <span class="mark"><Icon name={icon} size={24} /></span>
  <h2>{title}</h2>
  <p>{text}</p>
  {#if href && action}<a class="go" {href}><Icon name="bolt" size={18} /> {action}</a>
  {:else if onclick && action}<button type="button" class="go" {onclick}><Icon name="plus" size={18} /> {action}</button>{/if}
</section>

<style>
  .first {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    gap: 0.75rem;
    margin-bottom: 0.75rem;
    padding-block: 1.75rem;
    text-align: center;
  }
  .mark {
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: var(--accent-soft);
    color: var(--accent-hi);
  }
  h2,
  p {
    margin: 0;
    text-wrap: balance;
  }
  p {
    max-width: min(34ch, 100%);
    color: var(--muted);
  }
  .go {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    width: auto;
    min-height: 48px;
    margin-top: 0.25rem;
    padding: 0.5rem 1.5rem;
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--accent);
    color: var(--accent-ink);
    font-weight: 650;
    text-decoration: none;
  }
</style>
