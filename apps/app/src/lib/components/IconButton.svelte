<script lang="ts">
  import Icon, { type IconName } from './Icon.svelte';

  /** The one round icon button (DR-0037), e.g. every "+" add: 40px, one surface step up, accent icon. `label` names it. */
  let {
    label,
    icon = 'plus',
    href,
    onclick,
    disabled = false,
    pressed,
  }: {
    label: string;
    icon?: IconName;
    href?: string;
    onclick?: () => void;
    disabled?: boolean;
    /** A toggle (e.g. the favourite star): exposes `aria-pressed` and fills the icon while on. */
    pressed?: boolean;
  } = $props();
</script>

{#if href && !disabled}
  <a class="icon-button" {href} aria-label={label} title={label}><Icon name={icon} size={20} /></a>
{:else}
  <button type="button" class="icon-button" class:on={pressed} {disabled} aria-label={label} title={label} aria-pressed={pressed} {onclick}><Icon name={icon} size={20} /></button>
{/if}

<style>
  .icon-button {
    flex: none;
    display: inline-grid;
    place-items: center;
    width: 40px;
    height: 40px;
    min-height: 40px;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--surface-hi);
    box-shadow: none;
    color: var(--accent-hi);
    text-decoration: none;
    transition: background-color 160ms var(--ease), transform 140ms var(--ease);
  }
  .icon-button.on {
    background: var(--accent-soft);
  }
  .icon-button.on :global(svg path) {
    fill: currentColor;
  }
  .icon-button:active:not(:disabled) {
    background: var(--raised);
    transform: scale(0.94);
  }
  @media (prefers-reduced-motion: reduce) {
    .icon-button {
      transition: none;
    }
  }
</style>
