<script lang="ts">
  import SectionHeader from '#lib/components/SectionHeader.svelte';
  import ProfileMenu from '#lib/components/ProfileMenu.svelte';
  import { t, type MessageKey } from '#lib/i18n';
  import { onMount } from 'svelte';
  import { session } from '#lib/session';
  import AppNav from '#lib/components/AppNav.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import { sync } from '#lib/offline/sync.svelte';
  import { waitingText } from '#lib/sync-text';
  import { appUpdates } from '#lib/updates.svelte';
  import { studioApi } from '#lib/coach/studio-api';
  import type { ComponentProps } from 'svelte';

  const landingUrl = new URL(
    '/descarga',
    import.meta.env.VITE_LANDING_URL || 'https://gym-up-web.gymup-phase0-spike.workers.dev',
  ).toString();
  let qrVisible = $state(false);
  let qrLoading = $state(false);
  let qrDataUrl = $state('');
  let shareMessage = $state('');

  type IconName = ComponentProps<typeof Icon>['name'];

  onMount(() => {
    void session.require();
    void appUpdates.check(true);
  });

  const links: Array<{ href: string; title: MessageKey; hint: MessageKey; icon: IconName }> = [
    { href: '/nutrition', title: 'more.nutrition', hint: 'more.nutritionHint', icon: 'utensils' },
    { href: '/history', title: 'more.history', hint: 'more.historyHint', icon: 'history' },
    { href: '/supplements', title: 'more.supplements', hint: 'more.supplementsHint', icon: 'check' },
    { href: '/photos', title: 'more.photos', hint: 'more.photosHint', icon: 'camera' },
    { href: '/feedback', title: 'feedback.title', hint: 'feedback.lead', icon: 'users' },
    { href: '/voice-benchmark', title: 'more.voiceBenchmark', hint: 'more.voiceBenchmarkHint', icon: 'mic' },
    { href: '/settings', title: 'more.settings', hint: 'more.settingsHint', icon: 'sliders' },
  ];
  // The voice studio is for the admin and the people the admin let in.
  let studioAllowed = $state(false);
  onMount(() => {
    void studioApi.access().then((a) => (studioAllowed = a.allowed)).catch(() => {});
  });
  type Link = { href: string; title: MessageKey; hint: MessageKey; icon: IconName };
  // Grouped by purpose: what you log, the community, the app itself, and tools for the admin and testers.
  const groups = $derived.by(() => {
    const by = (h: string) => links.find((l) => l.href === h)!;
    const tools: Link[] = [by('/voice-benchmark')];
    if (session.user?.isAdmin) tools.unshift({ href: '/admin/users', title: 'admin.users.navTitle', hint: 'admin.users.navHint', icon: 'users' });
    if (session.user?.isAdmin || studioAllowed) tools.push({ href: '/voice-studio', title: 'more.voiceStudio', hint: 'more.voiceStudioHint', icon: 'mic' });
    return [
      { title: 'more.group.log' as MessageKey, items: ['/nutrition', '/history', '/supplements', '/photos'].map(by) },
      { title: 'more.group.community' as MessageKey, items: [by('/feedback')] },
      { title: 'more.group.app' as MessageKey, items: [by('/settings')] },
      { title: 'more.group.tools' as MessageKey, items: tools },
    ];
  });

  async function shareApp() {
    shareMessage = '';
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Gym Up', text: t('more.shareText'), url: landingUrl });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(landingUrl);
      shareMessage = t('more.linkCopied');
    } catch {
      shareMessage = t('more.copyLinkManually');
    }
  }

  async function toggleQr() {
    if (qrLoading) return;
    if (qrDataUrl) {
      qrVisible = !qrVisible;
      return;
    }

    qrLoading = true;
    try {
      const QRCode = (await import('qrcode')).default;
      qrDataUrl = await QRCode.toDataURL(landingUrl, {
        width: 240,
        margin: 2,
        color: { dark: '#17171a', light: '#ffffff' },
      });
      qrVisible = true;
    } catch {
      shareMessage = t('more.qrError');
    } finally {
      qrLoading = false;
    }
  }
</script>

<main>
  <h1>{t('nav.more')}</h1>
  <ProfileMenu />
  {#if sync.waiting}
    <section class="card waiting" aria-label={waitingText()}>
      <span class="ico ember"><Icon name="cloud" size={18} /></span>
      <p role="status"><strong>{waitingText()}</strong><span class="muted hint">{t('sync.keptHere')}</span></p>
      <button type="button" aria-busy={sync.syncing} aria-label={sync.syncing ? t('sync.syncing') : undefined} onclick={() => sync.kick(true)}><span class="busy-label">{t('sync.retry')}</span>{#if sync.syncing}<span class="busy-spin" aria-hidden="true"></span>{/if}</button>
    </section>
  {/if}
  {#each groups as g (g.title)}
    <section class="group" aria-labelledby={`grp-${g.title}`}>
      <SectionHeader title={t(g.title)} id={`grp-${g.title}`} />
      <ul class="list">
        {#each g.items as l (l.href)}
          <li>
            <a href={l.href}>
              <span class="ico extra"><Icon name={l.icon} size={18} /></span>
              <span class="grow">
                <strong>{t(l.title)}</strong>
                <span class="muted hint">{t(l.hint)}</span>
              </span>
              <span class="chev" aria-hidden="true"><Icon name="right" size={18} /></span>
            </a>
          </li>
            {/each}
      </ul>
    </section>
  {/each}

  <section class="card share-card" aria-labelledby="share-title">
    <div class="share-heading fit">
      <span class="ico extra"><Icon name="share" size={18} /></span>
      <div>
        <h2 id="share-title">{t('more.shareTitle')}</h2>
        <p class="muted hint">{t('more.shareHint')}</p>
      </div>
    </div>
    <div class="share-actions">
      <button type="button" class="primary" onclick={shareApp}>
        <Icon name="share" size={18} />{t('more.sendLink')}
      </button>
      <button type="button" class="qr-button" onclick={toggleQr} disabled={qrLoading} aria-busy={qrLoading} aria-expanded={qrVisible} aria-controls="more-qr" aria-label={qrLoading ? t('more.loadingQr') : undefined}>
        <span class="busy-label"><Icon name="qr" size={18} />{qrVisible ? t('more.hideQr') : t('more.showQr')}</span>{#if qrLoading}<span class="busy-spin" aria-hidden="true"></span>{/if}
      </button>
    </div>
    {#if shareMessage}<p class="muted share-message" role="status">{shareMessage}</p>{/if}
    {#if shareMessage === t('more.copyLinkManually')}<a class="landing-link" href={landingUrl} target="_blank" rel="noreferrer">{landingUrl}</a>{/if}
    {#if qrVisible && qrDataUrl}
      <div id="more-qr" class="qr-preview">
        <img src={qrDataUrl} alt={t('more.qrAlt')} width="240" height="240" />
        <span class="muted hint">{t('more.qrCaption')}</span>
      </div>
    {/if}
  </section>

  {#if appUpdates.supported}
    <section class="card updates">
      <strong>{t('update.check')}</strong>
      <p class="muted hint">
        {#if appUpdates.installedVersion}{t('update.installed', { version: appUpdates.installedVersion })} · {/if}
        {#if appUpdates.checking}
          {t('update.checking')}
        {:else if appUpdates.available}
          {t('update.description', { version: appUpdates.available.version })}
        {:else if appUpdates.checked && !appUpdates.error}
          {t('update.current')}
        {/if}
      </p>
      {#if appUpdates.error}
        <p class="error" role="alert">{appUpdates.errorDetail || t('update.error')}</p>
      {/if}
      <div class="update-actions">
        {#if appUpdates.available}
          <button type="button" class="primary" disabled={appUpdates.downloading} onclick={() => appUpdates.install()}>
            {appUpdates.downloading
              ? appUpdates.progressPercent !== null
                ? t('update.progress', { percent: appUpdates.progressPercent })
                : t('update.downloading')
              : t('update.install')}
          </button>
        {/if}
        <button type="button" class:primary={!appUpdates.available} disabled={appUpdates.checking} onclick={() => appUpdates.check(true)}>
          {appUpdates.checking ? t('update.checking') : t('update.check')}
        </button>
      </div>
      {#if appUpdates.permissionRequired}<p class="muted hint">{t('update.permission')}</p>{/if}
    </section>
  {/if}
</main>

<AppNav />

<style>
  .group {
    margin-top: 1.25rem;
  }
  .share-card {
    margin-top: 1.5rem;
  }
  .ico {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: var(--radius-sm);
    background: var(--accent-soft);
    color: var(--accent-hi);
    flex: none;
  }
  .hint {
    font-size: var(--t-sm);
  }
  .waiting {
    display: flex;
    margin-top: 0.75rem;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.7rem;
  }
  .waiting p {
    flex: 1 1 10rem;
    display: grid;
    gap: 0.1rem;
    margin: 0;
  }
  .waiting button {
    width: auto;
    min-height: 44px;
    margin: 0;
    font-size: var(--t-sm);
  }
  .ico.ember {
    background: var(--surface-hi);
    color: var(--ember);
  }
  .share-card {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.75rem;
  }
  .share-heading {
    display: flex;
    align-items: center;
    gap: 0.7rem;
  }
  .share-heading h2 {
    margin: 0 0 0.15rem;
  }
  .share-heading p {
    margin: 0;
  }
  .share-actions {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr));
    gap: 0.5rem;
  }
  .share-actions button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    min-height: 48px;
    margin: 0;
    padding-inline: 0.5rem;
    font-size: var(--t-sm);
  }
  .share-actions .primary {
    width: auto;
  }
  .qr-button {
    background: var(--surface-hi);
    box-shadow: 0 0 0 1px var(--line-strong) inset;
  }
  .share-message {
    margin: 0;
    font-size: var(--t-sm);
  }
  .landing-link {
    display: flex;
    align-items: center;
    min-height: 44px;
    min-width: 0;
    font-size: var(--t-xs);
    overflow-wrap: anywhere;
  }
  .qr-preview {
    display: grid;
    justify-items: center;
    gap: 0.5rem;
    padding-top: 0.25rem;
  }
  .qr-preview img {
    display: block;
    width: min(240px, 100%);
    height: auto;
    padding: 0.5rem;
    border-radius: var(--radius-sm);
    background: #fff; /* dis-lint-ignore: a QR code needs a pure white quiet zone to scan */
  }
  .updates {
    display: grid;
    gap: 0.5rem;
    margin-top: 1rem;
  }
  .update-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
</style>
