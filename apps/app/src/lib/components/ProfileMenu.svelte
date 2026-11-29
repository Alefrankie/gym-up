<script lang="ts">
  import { session } from '#lib/session';
  import { t } from '#lib/i18n';
  import Avatar from './Avatar.svelte';
  import Icon from './Icon.svelte';
  import Sheet from './Sheet.svelte';

  /**
   * The account entry: the person's identity opens a bottom sheet with their account actions,
   * sign-out last, separated and in the danger colour.
   */
  let open = $state(false);
  let list = $state<HTMLElement>();
  const name = $derived(session.user?.displayName ?? '');

  function keys(event: KeyboardEvent) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const items = [...(list?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    if (!items.length) return;
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
      : event.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next]?.focus();
  }
</script>

{#if session.user}
  <button type="button" class="who" aria-haspopup="menu" aria-expanded={open} onclick={() => (open = true)}>
    <Avatar {name} size={40} />
    <span class="id">
      <strong>{name}</strong>
      <span class="muted">{session.user.email}</span>
    </span>
    <Icon name="down" size={18} />
  </button>

  {#if open}
    <Sheet title={t('profile.title')} onclose={() => (open = false)}>
      <div class="ident">
        <Avatar {name} size={48} />
        <span class="id"><strong>{name}</strong><span class="muted">{session.user.email}</span></span>
      </div>
      <div class="menu" role="menu" tabindex="-1" bind:this={list} onkeydown={keys}>
        <a role="menuitem" href="/settings" data-sheet-initial-focus onclick={() => (open = false)}>
          <Icon name="sliders" size={20} /> {t('settings.title')}
        </a>
        <hr />
        <button type="button" role="menuitem" class="out" onclick={() => { open = false; void session.signOut(); }}>
          <Icon name="logout" size={20} /> {t('settings.signOut')}
        </button>
      </div>
    </Sheet>
  {/if}
{/if}

<style>
  .who {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    min-height: 64px;
    padding: 0.5rem 0.75rem;
    border-radius: var(--radius-card);
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line);
    text-align: left;
  }
  .id {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 0.1rem;
  }
  .id strong,
  .id span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .id span {
    font-size: var(--t-sm);
  }
  .ident {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 0.75rem;
  }
  .menu {
    display: grid;
  }
  .menu a,
  .menu button {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 52px;
    padding: 0 0.5rem;
    border-radius: var(--radius-sm);
    background: none;
    box-shadow: none;
    color: var(--text);
    font-weight: 550;
    text-decoration: none;
    text-align: left;
  }
  .menu a:active,
  .menu button:active {
    background: var(--surface-hi);
  }
  hr {
    width: 100%;
    margin: 0.35rem 0;
    border: 0;
    border-top: 1px solid var(--line);
  }
  .out {
    color: var(--danger) !important;
  }
</style>
