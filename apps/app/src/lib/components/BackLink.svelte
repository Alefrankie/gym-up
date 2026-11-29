<script lang="ts">
  import Icon from './Icon.svelte';

  /**
   * The one way back to the parent screen: a small muted text link with a left chevron, at the top of a page.
   * `onclick` (e.g. `history.back()`) replaces the navigation; `href` stays as the fallback target.
   * Modals keep their own round back button (Overlay).
   */
  let { href, label, onclick }: { href: string; label: string; onclick?: () => void } = $props();
</script>

<p class="backlink">
  <a
    class="back"
    {href}
    onclick={onclick
      ? (e) => {
          e.preventDefault();
          onclick();
        }
      : undefined}><Icon name="left" size={18} /> {label}</a
  >
</p>

<style>
  .backlink {
    margin: 0 0 0.25rem;
  }
  .back {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    min-height: 44px;
    margin-left: -0.25rem;
    padding-right: 0.5rem;
    color: var(--muted);
    text-decoration: none;
    font-size: var(--t-sm);
    font-weight: 500;
  }
  .back:active {
    color: var(--text);
  }
</style>
