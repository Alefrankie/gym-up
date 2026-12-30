<script lang="ts">
  import LoadError from '#lib/components/LoadError.svelte';
  import BackLink from '#lib/components/BackLink.svelte';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { askConfirm } from '#lib/confirm.svelte';
  import { t, tn, dateLocale } from '#lib/i18n';
  import { onDestroy, onMount } from 'svelte';
  import { photoListResponseSchema, type PhotoDto } from '@gym-up/contracts';
  import { ApiRequestError, NetworkError } from '#lib/api/client';
  import { deleteRequest, fetchBlob } from '#lib/api/binary';
  import { cachedGet, invalidateCache } from '#lib/offline/cache';
  import { dropPhoto, keepPhoto, sendWaitingPhotos, waitingPhotos, type WaitingPhoto } from '#lib/offline/photo-queue';
  import { compressImage } from '#lib/image';
  import { session } from '#lib/session';
  import AppNav from '#lib/components/AppNav.svelte';
  import FirstStep from '#lib/components/FirstStep.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import Overlay from '#lib/components/Overlay.svelte';
  import PhotoCompare from '#lib/components/PhotoCompare.svelte';

  let photos = $state<PhotoDto[] | null>(null);
  let urls = $state<Record<string, string>>({});
  let error = $state<string | null>(null);
  let busy = $state(false);
  let deleting = $state(false);
  /** Taken but not on the server yet: kept on this phone, and sent by themselves when they can be. */
  let waiting = $state.raw<WaitingPhoto[]>([]);
  let viewing = $state<PhotoDto | null>(null);
  let comparing = $state(false);

  function describe(e: unknown, fallback: string): string {
    if (e instanceof NetworkError) return t('photos.needsConnection');
    if (e instanceof ApiRequestError) {
      return e.status === 503 ? t('photos.disabled') : e.message;
    }
    return fallback;
  }

  async function load() {
    try {
      photos = (
        await cachedGet('/photos', photoListResponseSchema, {
          onCached: (c) => {
            photos = c.data;
            void loadThumbnails(c.data);
          },
        })
      ).data;
      void loadThumbnails(photos);
    } catch (e) {
      error = describe(e, t('photos.loadError'));
    }
  }

  let gone = false;
  const asked = new Set<string>();

  /** Fetched with the bearer token and shown through object URLs, newest first and a few at a time. */
  async function loadThumbnails(list: PhotoDto[]) {
    const waiting = list.filter((p) => !asked.has(p.id));
    for (const p of waiting) asked.add(p.id);
    const next = async () => {
      for (let p = waiting.shift(); p && !gone; p = waiting.shift()) {
        try {
          const blob = await fetchBlob(`/photos/${p.id}/file`);
          if (!gone) urls[p.id] = URL.createObjectURL(blob);
        } catch {
          // A missing thumbnail must not hide the others; the next load asks for it again.
          asked.delete(p.id);
        }
      }
    };
    await Promise.all([next(), next(), next(), next()]);
  }

  onMount(async () => {
    if (!(await session.require())) return;
    waiting = await waitingPhotos();
    await Promise.all([load(), send()]);
  });

  onDestroy(() => {
    gone = true;
    Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
  });

  async function pick(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || busy) return;
    busy = true;
    error = null;
    try {
      await keepPhoto(await compressImage(file), file.lastModified);
      waiting = await waitingPhotos();
    } catch {
      error = t('photos.uploadError');
    }
    busy = false;
    await send();
  }

  async function send() {
    if (busy || !waiting.length) return;
    busy = true;
    try {
      const { refused } = await sendWaitingPhotos();
      for (const r of refused) {
        error = describe(r.error, t('photos.uploadError'));
        await dropPhoto(r.photo.id);
      }
      const left = await waitingPhotos();
      const arrived = waiting.length - left.length > refused.length;
      waiting = left;
      if (arrived) await load();
    } finally {
      busy = false;
    }
  }

  async function remove(p: PhotoDto) {
    if (deleting) return;
    if (!await askConfirm({ message: t('photos.confirmDelete'), confirmLabel: t('common.delete') })) return;
    deleting = true;
    error = null;
    try {
      await deleteRequest(`/photos/${p.id}`);
      URL.revokeObjectURL(urls[p.id] ?? '');
      delete urls[p.id];
      viewing = null;
      await invalidateCache(['/photos']);
      await load();
    } catch (e) {
      // Closed so the reason, on the screen under it, can be read.
      viewing = null;
      error = describe(e, t('photos.deleteError'));
    } finally {
      deleting = false;
    }
  }

  const fmt = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
</script>

<main>
  <BackLink href="/more" label={t('nav.more')} />
  <h1>{t('more.photos')}</h1>
  <p class="privacy muted"><Icon name="key" size={16} /> {t('photos.privacy')}</p>
  {#if error}<LoadError message={error} retry={!photos} />{/if}

  {#if waiting.length && !busy}<LoadError message={tn('photos.notSent', waiting.length)} retry onretry={send} />{/if}

  <div class="actions">
    <label class="cta" class:disabled={busy}>
      <Icon name="camera" size={18} />
      {busy ? t('photos.uploading') : t('photos.take')}
      <input type="file" accept="image/*" capture="environment" onchange={pick} disabled={busy} class="sr-only" />
    </label>
    <label class="cta secondary" class:disabled={busy}>
      <Icon name="plus" size={18} />
      {t('photos.gallery')}
      <input type="file" accept="image/*" onchange={pick} disabled={busy} class="sr-only" />
    </label>
  </div>

  {#if !photos && !error}
    <Skeleton variant="card" rows={2} height={200} />
  {:else if photos && photos.length === 0}
    <FirstStep icon="camera" title={t('photos.empty')} text={t('photos.emptyText')} />
  {:else if photos}
    {#if photos.length > 1}
      <button type="button" class="compare" onclick={() => (comparing = true)}><Icon name="swap" size={18} /> {t('photos.compare')}</button>
    {/if}
    <div class="grid">
      {#each photos as p (p.id)}
        <button type="button" class="thumb" onclick={() => (viewing = p)} aria-label={t('photos.photoOf', { date: fmt(p.photoDate) })}>
          {#if urls[p.id]}<img src={urls[p.id]} alt={p.caption ?? t('photos.alt')} />{:else}<span class="muted">…</span>{/if}
          <span class="date">{fmt(p.photoDate)}</span>
        </button>
      {/each}
    </div>
  {/if}

  {#if comparing && photos && photos.length > 1}
    <PhotoCompare {photos} {urls} date={fmt} onclose={() => (comparing = false)} />
  {/if}

  {#if viewing}
    <Overlay title={fmt(viewing.photoDate)} onclose={() => (viewing = null)}>
      <div class="viewer">
        {#if urls[viewing.id]}<img src={urls[viewing.id]} alt={viewing.caption ?? t('photos.alt')} />{/if}
        {#if viewing.caption}<p class="muted">{viewing.caption}</p>{/if}
        <button type="button" class="danger-link" disabled={deleting} aria-busy={deleting} onclick={() => viewing && remove(viewing)}><Icon name="trash" size={16} /> {t('photos.delete')}</button>
      </div>
    </Overlay>
  {/if}
</main>

<AppNav />

<style>
  .privacy {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: var(--t-sm);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin: 0.75rem 0 1.25rem;
  }
  .compare {
    width: 100%;
    margin-bottom: 0.75rem;
  }
  .actions > * {
    flex: 1 1 7rem;
  }
  .cta {
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    min-height: var(--control);
    padding: 0.5rem 0.75rem;
    border-radius: var(--radius-sm);
    background: var(--accent);
    color: var(--accent-ink);
    font-size: var(--t-base);
    font-weight: 600;
    text-align: center;
    cursor: pointer;
  }
  .cta.secondary {
    background: var(--surface-hi);
    box-shadow: 0 0 0 1px var(--line) inset;
    color: var(--text);
    font-weight: 550;
  }
  .cta.disabled {
    opacity: 0.45;
    cursor: default;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.4rem;
  }
  .thumb {
    position: relative;
    aspect-ratio: 3 / 4;
    min-height: 44px;
    padding: 0;
    overflow: hidden;
    border-radius: var(--radius-sm);
    background: var(--surface);
    box-shadow: var(--shadow-card);
  }
  .thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  /* Date label sits on a small solid chip so it reads on any photo. */
  .date {
    position: absolute;
    left: 0.3rem;
    bottom: 0.3rem;
    padding: 0.1rem 0.35rem;
    border-radius: 4px;
    background: rgb(14 14 16 / 0.78);
    color: var(--text);
    font-size: var(--t-xs);
    font-weight: 500;
  }
  .viewer {
    display: grid;
    justify-items: center;
    gap: 0.75rem;
  }
  .viewer p {
    margin: 0;
    font-size: var(--t-sm);
  }
  .viewer img {
    max-width: 100%;
    max-height: 70vh;
    border-radius: var(--radius-card);
  }
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
  }
  .thumb {
    display: block;
  }
</style>
