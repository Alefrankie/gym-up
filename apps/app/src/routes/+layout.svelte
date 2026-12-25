<script lang="ts">
  import { reloadScreen, screenAttempt } from '#lib/reload-screen';
  import { localDay } from '#lib/dates';
  import { isBusy, isStale } from '#lib/new-day';
  import '../app.css';
  import { onMount } from 'svelte';
  import { navigating, page } from '$app/state';
  import { afterNavigate, beforeNavigate, onNavigate } from '$app/navigation';
  import { startPhotoQueue } from '#lib/offline/photo-queue';
  import { sync } from '#lib/offline/sync.svelte';
  import { htmlLang, i18n, t, tn } from '#lib/i18n';
  import { rememberPlace, returnToPlace } from '#lib/keep-place';
  import { nudge } from '#lib/nudge.svelte';
  import { appUpdates } from '#lib/updates.svelte';
  import FloatingNotice from '#lib/components/FloatingNotice.svelte';
  import ProgressBar from '#lib/components/ProgressBar.svelte';
  import { confirmState, answerConfirm } from '#lib/confirm.svelte';
  import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';

  let { children } = $props();

  // A change that reaches the server within a few seconds is nothing to report: only offline or stuck sends show.
  let syncStuck = $state(false);
  $effect(() => {
    if (sync.pending === 0) {
      syncStuck = false;
      return;
    }
    const timer = setTimeout(() => (syncStuck = true), 5000);
    return () => clearTimeout(timer);
  });
  const showSync = $derived((sync.pending > 0 && (sync.offline || sync.serverDown || syncStuck)) || sync.failed.length > 0);
  // During a workout the notice says it once and leaves: it would cover the exercise's name for the whole session.
  const inWorkout = $derived(page.route.id?.startsWith('/workout/') ?? false);
  let syncSeen = $state(false);
  $effect(() => {
    if (sync.pending === 0) syncSeen = false;
  });
  const pendingStatus = $derived(sync.offline ? t('sync.offline') : sync.serverDown ? t('sync.serverDown') : sync.syncing ? t('sync.syncing') : t('sync.pending'));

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

  // Going back to a list returns to the row that was opened.
  beforeNavigate(rememberPlace);
  afterNavigate(returnToPlace);

  // The phone keeps the app open overnight: on the next day, the screen that says what today is starts over.
  let builtOn = localDay();
  afterNavigate((nav) => {
    if (nav.from?.route.id !== nav.to?.route.id) builtOn = localDay();
  });
  function startNewDay() {
    if (!isStale({ route: page.route.id, builtOn, visible: document.visibilityState === 'visible', busy: isBusy() })) return;
    builtOn = localDay();
    reloadScreen();
  }
  $effect(() => {
    const timer = setInterval(startNewDay, 60_000);
    return () => clearInterval(timer);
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
    startPhotoQueue();
    void appUpdates.check();

    // The Android WebView has its own native offline storage and does not need this worker.
    if (
      !import.meta.env.DEV &&
      'serviceWorker' in navigator &&
      window.location.protocol === 'https:' &&
      !('__TAURI_INTERNALS__' in window)
    ) {
      // Saving the app for offline use waits until the first screen has had the network to itself.
      const timer = setTimeout(() => void navigator.serviceWorker.register('/sw.js').catch(() => {}), 3000);
      return () => clearTimeout(timer);
    }
  });

  // Screen readers and the keyboard use the page language; keep it in step with the chosen one.
  $effect(() => {
    document.documentElement.lang = htmlLang(i18n.locale);
  });

</script>

<svelte:document onvisibilitychange={startNewDay} />

<!-- Immediate feedback for any screen change: a thin accent bar while the next screen loads. -->
{#if navigating.to}<div class="nav-progress" role="progressbar" aria-label={t('common.loading')} aria-busy="true"></div>{/if}

{#key $screenAttempt}{@render children()}{/key}

{#if nudge.text}
  <FloatingNotice
    placement={page.route.id === '/workout/[id]/[exercise]' ? 'workout' : 'top'}
    ms={nudge.ms}
    icon={nudge.kind === 'coach' ? 'bolt' : nudge.kind === 'error' ? 'alert' : 'check'}
    tone={nudge.kind === 'error' ? 'danger' : 'accent'}
    title={nudge.kind === 'coach' ? t('workout.coachNotice') : undefined}
    message={nudge.text}
    ondismiss={() => nudge.hide()}
  />
{/if}

{#if showSync}
  <div class="sync-dock">
    {#if sync.pending > 0 && (sync.offline || sync.serverDown || syncStuck) && !(inWorkout && syncSeen)}
      <FloatingNotice
        ms={inWorkout ? 6000 : undefined}
        autoDismiss={inWorkout}
        ondismiss={inWorkout ? () => (syncSeen = true) : undefined}
        placement="stacked"
        icon="cloud"
        tone="ember"
        message="{pendingStatus}: {tn('sync.changesToSend', sync.pending)}"
        actions={sync.syncing ? [] : [{ label: t('sync.retry'), onclick: () => sync.kick(true) }]}
      />
    {/if}
    {#each sync.failed as item (item.seq)}
      <FloatingNotice
        placement="stacked"
        icon="alert"
        tone="danger"
        role="alert"
        message={t('sync.failed', { error: item.error })}
        actions={[
          { label: t('sync.retry'), onclick: () => sync.retry(item.seq) },
          { label: t('sync.discard'), onclick: () => sync.discard(item.seq), variant: 'ghost' },
        ]}
      />
    {/each}
  </div>
{/if}

{#if appUpdates.supported && appUpdates.available && !appUpdates.dismissed}
  <FloatingNotice
    placement="update"
    icon="up"
    label={t('update.title')}
    title={t('update.title')}
    message={t('update.description', { version: appUpdates.available.version })}
    actionsLayout="stacked"
    actions={appUpdates.downloading
      ? []
      : [
          { label: t('update.install'), onclick: () => appUpdates.install(), variant: 'primary' },
          { label: t('update.dismiss'), onclick: () => appUpdates.dismiss(), variant: 'ghost' },
        ]}
    ondismiss={appUpdates.downloading ? undefined : () => appUpdates.dismiss()}
  >
    {#if appUpdates.available.releaseNotes}
      <p class="update-detail update-notes">{t('update.notes')}: {appUpdates.available.releaseNotes}</p>
    {/if}
    {#if appUpdates.downloading}
      <p class="update-detail update-progress" aria-live="polite">
        {appUpdates.progressPercent === null
          ? t('update.downloading')
          : t('update.progress', { percent: appUpdates.progressPercent })}
      </p>
      <ProgressBar value={appUpdates.progressPercent} />
    {/if}
    {#if appUpdates.permissionRequired}
      <p class="update-detail">{t('update.permission')}</p>
    {/if}
    {#if appUpdates.error}<p class="update-detail error" role="alert">{appUpdates.errorDetail || t('update.downloadError')}</p>{/if}
  </FloatingNotice>
{/if}
{#if confirmState.current}
  {@const req = confirmState.current}
  {#key req}
    <ConfirmDialog
      title={req.title ?? t('common.confirmTitle')}
      message={req.message}
      confirmLabel={req.confirmLabel ?? t('common.confirm')}
      cancelLabel={req.cancelLabel}
      danger={req.danger ?? true}
      onanswer={answerConfirm}
    />
  {/key}
{/if}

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
  .sync-dock {
    position: fixed;
    inset-inline: max(1rem, env(safe-area-inset-left)) max(1rem, env(safe-area-inset-right));
    top: calc(env(safe-area-inset-top) + 0.75rem);
    z-index: 50;
    max-width: 26rem;
    margin: 0 auto;
    display: grid;
    gap: 0.4rem;
    pointer-events: none;
  }
  .sync-dock > :global(*) {
    pointer-events: auto;
  }
  .update-detail {
    margin: 0.15rem 0 0;
    color: var(--muted);
    font-size: var(--t-sm);
  }
  .update-notes {
    color: var(--text);
  }
  .update-progress {
    margin-bottom: 0.25rem;
  }
</style>
