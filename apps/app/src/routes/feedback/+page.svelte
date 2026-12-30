<script lang="ts">
  import { attemptIds } from '#lib/attempt-ids';
  import { guardUnsaved } from '#lib/unsaved';
  import LoadError from '#lib/components/LoadError.svelte';
  import Select from '#lib/components/Select.svelte';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { onMount } from 'svelte';
  import { api, NetworkError } from '#lib/api/client';
  import { session } from '#lib/session';
  import { t } from '#lib/i18n';
  import { createFeedbackRequestSchema, feedbackListSchema, feedbackItemSchema, type FeedbackItemDto } from '@gym-up/contracts';
  import BackLink from '#lib/components/BackLink.svelte';
  import AppNav from '#lib/components/AppNav.svelte';
  import SortableRows from '#lib/components/SortableRows.svelte';

  let items = $state<FeedbackItemDto[]>([]);
  let title = $state('');
  let description = $state('');
  let category = $state<'idea' | 'bug' | 'other'>('idea');
  let busy = $state(false);
  let loading = $state(true);
  let canManage = $state(false);
  let error = $state('');
  let loadError = $state('');
  let notice = $state('');

  guardUnsaved(() => !!(title.trim() || description.trim()));

  async function refresh() {
    loadError = '';
    try {
      if (!(await session.require())) return;
      const result = await api('/feedback', { schema: feedbackListSchema });
      items = result.items; canManage = result.canManage;
    } catch (e) {
      loadError = e instanceof NetworkError ? t('feedback.needsConnection') : t('feedback.loadError');
    } finally { loading = false; }
  }
  onMount(() => { void refresh(); });

  const ids = attemptIds();

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    error = ''; notice = '';
    const body = createFeedbackRequestSchema.safeParse({ title, description, category });
    if (!body.success) { error = t('feedback.saveError'); return; }
    busy = true;
    try {
      const created = await api('/feedback', { method: 'POST', body: { ...body.data, id: ids.for(body.data) }, schema: feedbackItemSchema });
      ids.done(body.data);
      items = [created, ...items]; title = ''; description = ''; category = 'idea'; notice = t('feedback.saved');
    } catch { error = t('feedback.saveError'); }
    finally { busy = false; }
  }

  /** A row that could not be changed or deleted: told by the list, not in the form above it. */
  let boardError = $state('');

  async function setStatus(item: FeedbackItemDto, status: FeedbackItemDto['status']) {
    boardError = '';
    const put = (next: FeedbackItemDto) => (items = items.map((entry) => entry.id === next.id ? next : entry));
    // Shown at once; the old state comes back if the server did not take it.
    put({ ...item, status });
    try {
      put(await api(`/feedback/${item.id}/status`, { method: 'PATCH', body: { status }, schema: feedbackItemSchema }));
    } catch {
      put(item);
      boardError = t('feedback.statusError');
    }
  }

  async function remove(item: FeedbackItemDto) {
    boardError = '';
    try {
      await api(`/feedback/${item.id}`, { method: 'DELETE' });
      items = items.filter((entry) => entry.id !== item.id);
    } catch { boardError = t('feedback.deleteError'); }
  }

  type View = 'pending' | 'resolved' | 'all';
  let view = $state<View>('pending');
  let categoryFilter = $state<'all' | 'idea' | 'bug' | 'other'>('all');
  const inView = (item: FeedbackItemDto) =>
    (view === 'all' || (view === 'resolved') === (item.status === 'resolved')) &&
    (categoryFilter === 'all' || item.category === categoryFilter);
  const shown = $derived(items.filter(inView));
  const count = (v: View) => items.filter((i) => v === 'all' || (v === 'resolved') === (i.status === 'resolved')).length;

  const statuses = ['open', 'planned', 'in_progress', 'resolved'] as const;
</script>

<main>
  <BackLink href="/more" label={t('nav.more')} />
  <h1>{t('feedback.title')}</h1>
  <p class="muted lead">{t('feedback.lead')}</p>

  <section class="card">
    <h2 class="first">{t('feedback.new')}</h2>
    <form onsubmit={submit}>
      <label>{t('feedback.titleLabel')}<input bind:value={title} maxlength="120" minlength="3" required /></label>
      <label>{t('feedback.descriptionLabel')}<textarea bind:value={description} maxlength="1000" rows="3"></textarea></label>
      <div class="field"><span class="field-label">{t('feedback.category')}</span><Select bind:value={category} label={t('feedback.category')} options={[{ value: 'idea', label: t('feedback.idea') }, { value: 'bug', label: t('feedback.bug') }, { value: 'other', label: t('feedback.other') }]} /></div>
      {#if error}<p class="error" role="alert">{error}</p>{/if}
      {#if notice}<p class="ok" role="status">{notice}</p>{/if}
      <button class="primary" disabled={busy} aria-busy={busy} aria-label={busy ? t('common.saving') : undefined}><span class="busy-label">{t('feedback.submit')}</span>{#if busy}<span class="busy-spin" aria-hidden="true"></span>{/if}</button>
    </form>
  </section>

  <section class="board" aria-label={t('feedback.title')}>
    <div class="filters" role="group" aria-label={t('feedback.filters')}>
      {#each ['pending', 'resolved', 'all'] as const as v (v)}
        <button type="button" class="chip" class:on={view === v} aria-pressed={view === v} onclick={() => (view = v)}>{t(`feedback.view.${v}`)}{#if !loading && !loadError}{' '}<span class="n">{count(v)}</span>{/if}</button>
      {/each}
      <div class="cat"><Select bind:value={categoryFilter} label={t('feedback.category')} options={[{ value: 'all', label: t('feedback.allCategories') }, { value: 'idea', label: t('feedback.idea') }, { value: 'bug', label: t('feedback.bug') }, { value: 'other', label: t('feedback.other') }]} /></div>
    </div>
    {#if items.some((i) => i.canDelete)}<p class="muted hint">{t('feedback.swipeHint')}</p>{/if}
    {#if boardError}<LoadError message={boardError} />{/if}
    {#if loading}<Skeleton variant="card" rows={3} height={96} label={t('feedback.loading')} />
    {:else if loadError}<LoadError message={loadError} retry={!items.length} onretry={refresh} />
    {:else if shown.length === 0}<p class="muted empty">{items.length ? t('feedback.emptyFilter') : t('feedback.empty')}</p>
    {:else}
      <SortableRows items={shown} key={(i) => i.id} reorderable={false} onreorder={() => {}} onremove={remove} removeConfirm={(i) => ({ message: t('feedback.deleteConfirm', { title: i.title }), confirmLabel: t('common.delete') })} canRemove={(i) => i.canDelete}>
        {#snippet row(item)}
        <article class="card item" class:resolved={item.status === 'resolved'}>
          <div class="top"><span class="badge">{t(`feedback.${item.category}` as Parameters<typeof t>[0])}</span><span class="status" class:done={item.status === 'resolved'}>{t(`feedback.status.${item.status}` as Parameters<typeof t>[0])}</span></div>
          <h2>{item.title}</h2>
          {#if item.description}<p class="description">{item.description}</p>{/if}
          <div class="foot"><span class="muted">{t('feedback.author', { name: item.authorName })}</span>
            {#if canManage}<div class="status-control"><Select value={item.status} label={t('feedback.ownStatus')} options={statuses.map((status) => ({ value: status, label: t(`feedback.status.${status}` as Parameters<typeof t>[0]) }))} onchange={(value) => setStatus(item, value as FeedbackItemDto['status'])} /></div>{/if}
          </div>
        </article>
        {/snippet}
      </SortableRows>
    {/if}
  </section>
</main>
<AppNav />

<style>
  .field {
    display: grid;
    gap: 0.35rem;
  }
  .field-label {
    color: var(--muted);
    font-size: var(--t-sm);
  }
  .lead { margin-top: -.45rem; margin-bottom: 1rem; }
  .first { margin: 0 0 .75rem; }
  form { display: grid; gap: .75rem; }
  textarea { resize: vertical; }
  .board { display: grid; grid-template-columns: minmax(0, 1fr); gap: .75rem; margin: 1rem 0 6rem; }
  .item { padding: 1rem; }
  .item h2 { margin: .65rem 0 .35rem; font-size: var(--t-lg); }
  .description { margin: 0 0 .75rem; white-space: pre-wrap; overflow-wrap: anywhere; }
  .top, .foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .6rem; }
  .status { border-radius: var(--radius-pill); padding: .25rem .6rem; font-size: var(--t-xs); }
  .status { background: var(--raised); color: var(--muted); }
  .status.done { color: var(--accent-hi); }
  .resolved { opacity: .8; }
  .foot { border-top: 1px solid var(--line); padding-top: .65rem; font-size: var(--t-sm); }
  .filters { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
  .filters .n { opacity: .7; margin-left: .2rem; }
  .cat { flex: 1 1 100%; min-width: 0; min-height: 40px; }
  @media (min-width: 560px) { .cat { flex: none; margin-left: auto; } }
  .hint { margin: 0; font-size: var(--t-xs); }
  .status-control { display: flex; align-items: center; gap: .4rem; font-size: var(--t-xs); }
</style>
