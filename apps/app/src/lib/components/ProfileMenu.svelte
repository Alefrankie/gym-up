<script lang="ts">
  import { session } from '#lib/session';
  import { t } from '#lib/i18n';
  import Avatar from './Avatar.svelte';
  import ActionSheet from './ActionSheet.svelte';
  import Icon from './Icon.svelte';

  /**
   * The account entry: the person's identity opens a bottom sheet with their account actions,
   * sign-out last, separated and in the danger colour.
   */
  let open = $state(false);
  const name = $derived(session.user?.displayName ?? '');
</script>

{#if session.user}
  <button type="button" class="who fit" aria-haspopup="menu" aria-expanded={open} onclick={() => (open = true)}>
    <span class="face extra"><Avatar {name} size={40} /></span>
    <span class="id">
      <strong>{name}</strong>
      <span class="muted">{session.user.email}</span>
    </span>
    <Icon name="down" size={18} />
  </button>

  {#if open}
    <ActionSheet
      title={t('profile.title')}
      items={[
        { label: t('settings.title'), icon: 'sliders', href: '/settings' },
        { label: t('settings.signOut'), icon: 'logout', danger: true, onselect: () => void session.signOut() },
      ]}
      onclose={() => (open = false)}
    >
      {#snippet header()}
        <div class="ident">
          <Avatar {name} size={48} />
          <span class="id"><strong>{name}</strong><span class="muted">{session.user?.email}</span></span>
        </div>
      {/snippet}
    </ActionSheet>
  {/if}
{/if}

<style>
  .face {
    display: flex;
  }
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
    flex: 1 1 6rem;
    min-width: 0;
    display: grid;
    gap: 0.1rem;
  }
  .id strong,
  .id span {
    overflow-wrap: anywhere;
  }
  .id span {
    font-size: var(--t-sm);
  }
  .ident {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 0.75rem;
  }
</style>
