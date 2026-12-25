<script lang="ts">
  import { t, type MessageKey } from '#lib/i18n';
  import { page } from '$app/state';
  import { waitingText } from '#lib/sync-text';
  import Icon, { type IconName } from './Icon.svelte';

  const links: Array<{ href: string; label: MessageKey; icon: IconName; match: string[] }> = [
    { href: '/dashboard', label: 'nav.home', icon: 'home', match: ['/dashboard', '/workout'] },
    { href: '/programs', label: 'nav.train', icon: 'dumbbell', match: ['/programs', '/library'] },
    { href: '/progress', label: 'nav.progress', icon: 'chart', match: ['/progress'] },
    { href: '/community', label: 'nav.community', icon: 'users', match: ['/community', '/groups'] },
    { href: '/more', label: 'nav.more', icon: 'more', match: ['/more', '/history', '/supplements', '/photos', '/settings', '/nutrition', '/feedback'] },
  ];
</script>

<!-- Floating dock, icons only (DR-0037): each item keeps its name for screen readers and as a tooltip. -->
<nav aria-label={t('nav.main')}>
  {#each links as link}
    {@const active = link.match.some((m) => page.url.pathname.startsWith(m))}
    {@const waiting = link.href === '/more' && page.route.id !== '/more' ? waitingText() : null}
    <a href={link.href} class:active aria-current={active ? 'page' : undefined} aria-label={waiting ? `${t(link.label)}. ${waiting}` : t(link.label)} title={t(link.label)}>
      <Icon name={link.icon} size={24} />
      {#if waiting}<span class="dot"></span>{/if}
    </a>
  {/each}
</nav>

<style>
  nav {
    view-transition-name: nav;
    position: fixed;
    left: 50%;
    bottom: calc(0.875rem + env(safe-area-inset-bottom));
    z-index: 40;
    transform: translateX(-50%);
    width: min(calc(100% - 2rem), 26rem);
    height: 64px;
    display: flex;
    align-items: center;
    justify-content: space-around;
    padding: 0 0.5rem;
    border-radius: var(--radius-dock);
    background: rgb(30 27 25 / 0.86);
    -webkit-backdrop-filter: blur(18px) saturate(1.2);
    backdrop-filter: blur(18px) saturate(1.2);
    box-shadow: 0 0 0 1px var(--line-strong), 0 18px 40px -12px rgb(0 0 0 / 0.8);
  }
  /* A phone on its side has little height and empty margins: the dock stands in the left one.
     ActionBar and the library's "+" use the same query to take back the room it leaves. */
  @media (orientation: landscape) and (max-height: 500px) and (min-width: 720px) {
    nav {
      left: max(0.75rem, env(safe-area-inset-left));
      top: 50%;
      bottom: auto;
      transform: translateY(-50%);
      flex-direction: column;
      width: 64px;
      height: min(calc(100% - 1.5rem), 21rem);
      padding: 0.5rem 0;
    }
  }
  /* Changes still on this phone: "More" says how many. */
  .dot {
    position: absolute;
    top: 8px;
    right: 12px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--ember);
  }
  a.active .dot {
    background: var(--accent-ink);
  }
  a {
    position: relative;
    display: grid;
    place-items: center;
    width: 56px;
    height: 48px;
    border-radius: var(--radius-md);
    color: var(--faint);
    text-decoration: none;
    -webkit-tap-highlight-color: transparent;
    transition:
      color 180ms var(--ease),
      background-color 220ms var(--ease),
      transform 140ms var(--ease);
  }
  /* Immediate feedback under the finger, before the next screen arrives. */
  a:active {
    transform: scale(0.9);
  }
  a:focus-visible {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
  a.active {
    background: var(--accent);
    color: var(--accent-ink);
  }
  @media (prefers-reduced-motion: reduce) {
    a {
      transition: none;
    }
    a:active {
      transform: none;
    }
  }
  @media (forced-colors: active) {
    a.active {
      outline: 2px solid Highlight;
    }
  }
</style>
