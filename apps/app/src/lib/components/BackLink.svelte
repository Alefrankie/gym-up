<script lang="ts">
  import Icon from './Icon.svelte';
  import { cameFrom, cameFromApp } from '#lib/keep-place';

  /**
   * The one way back to the parent screen: a small muted text link with a left chevron, at the top of a page.
   * `anywhere` is for a screen reached from several places: it returns to the one before, whichever it was, and to
   * `href` when the person arrived from outside the app.
   * When the previous screen is that parent it is a real step back: the list keeps its place and history does not pile up.
   * Modals keep their own round back button (Overlay).
   */
  let { href, label, anywhere = false }: { href: string; label: string; anywhere?: boolean } = $props();

  function back(e: MouseEvent) {
    // Ctrl, Shift or the middle button open the link elsewhere, as any link.
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    if (!(anywhere ? cameFromApp() : cameFrom(href))) return;
    e.preventDefault();
    history.back();
  }
</script>

<p class="backlink">
  <a
    class="back"
    {href}
    onclick={back}><Icon name="left" size={18} /> {label}</a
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
