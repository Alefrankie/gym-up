<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { navigating, page } from '$app/state';
  import { afterNavigate, onNavigate } from '$app/navigation';
  import { sync } from '#lib/offline/sync.svelte';
  import { htmlLang, i18n, t } from '#lib/i18n';
  import NudgeToast from '#lib/components/NudgeToast.svelte';
  import UpdateBanner from '#lib/components/UpdateBanner.svelte';
  import ConfirmHost from '#lib/components/ConfirmHost.svelte';

  let { children } = $props();

  // Screen changes cross-fade with a slight slide (reversed when going back). Only a change of route animates:
  // a query or hash change on the same screen updates in place. Skipped when the API is missing or motion is reduced.
  onNavigate((navigation) => {
    if (!document.startViewTransition) return;
    if (navigation.from?.route.id === navigation.to?.route.id) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.documentElement.dataset.nav = navigation.type === 'popstate' ? 'back' : 'forward';
    return new Promise((resolve) => {
      const transition = document.startViewTransition(async () => {
        resolve();
        await navigation.complete;
      });
      void transition.finished.finally(() => delete document.documentElement.dataset.nav);
    });
  });

  // Every screen's tab title follows its main heading ("Bench Press · Gym Up"), including headings that arrive
  // with the data. Screens that set their own <title> (login, register, download) keep it.
  const OWN_TITLE = new Set(['/login', '/register', '/descarga', '/voice-benchmark']);
  afterNavigate((nav) => {
    if (OWN_TITLE.has(nav.to?.route.id ?? '')) return;
    const apply = () => {
      const h1 = document.querySelector('main h1, h1')?.textContent?.trim();
      document.title = h1 ? `${h1} · Gym Up` : 'Gym Up';
    };
    apply();
    const watch = new MutationObserver(apply);
    watch.observe(document.body, { childList: true, subtree: true, characterData: true });
    setTimeout(() => watch.disconnect(), 4000);
  });

  // The sync loop runs for the whole life of the app, whichever screen is open.
  onMount(() => {
    sync.start();

    // The Android WebView has its own native offline storage and does not need this worker.
    if (
      !import.meta.env.DEV &&
      'serviceWorker' in navigator &&
      window.location.protocol === 'https:' &&
      !('__TAURI_INTERNALS__' in window)
    ) {
      void navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  });

  // Screen readers and the keyboard use the page language; keep it in step with the chosen one.
  $effect(() => {
    document.documentElement.lang = htmlLang(i18n.locale);
  });

</script>

<!-- Immediate feedback for any screen change: a thin accent bar while the next screen loads. -->
{#if navigating.to}<div class="nav-progress" role="progressbar" aria-label={t('common.loading')} aria-busy="true"></div>{/if}

{@render children()}

<NudgeToast workout={page.route.id === '/workout/[id]/[exercise]'} />
<UpdateBanner />
<ConfirmHost />

<style>
  .nav-progress {
    position: fixed;
    inset: env(safe-area-inset-top) 0 auto 0;
    z-index: 80;
    height: 3px;
    background: linear-gradient(90deg, transparent, var(--accent), var(--accent-hi));
    transform-origin: left;
    animation: nav-grow 1.2s var(--ease) forwards;
    pointer-events: none;
  }
  @keyframes nav-grow {
    from {
      transform: scaleX(0.05);
    }
    to {
      transform: scaleX(0.85);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .nav-progress {
      animation: none;
      transform: scaleX(0.6);
    }
  }
</style>
