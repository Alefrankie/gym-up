<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte';
  import { scale } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { t } from '#lib/i18n';
  import ActionBar from './ActionBar.svelte';

  type Action = Pick<ComponentProps<typeof ActionBar>, 'label' | 'icon' | 'trailingIcon' | 'href' | 'onclick' | 'variant' | 'disabled' | 'busy'>;

  /**
   * The floating bottom action of an editor, on the one ActionBar: the save button while there are unsaved changes,
   * then the button itself turns into a quick check (no "saved" caption), then the screen's own `action`
   * (with its optional `secondary` text action under it).
   */
  let {
    dirty,
    saved,
    busy = false,
    disabled = false,
    label = t('common.saveChanges'),
    onsave,
    action,
    secondary,
  }: {
    dirty: boolean;
    saved: boolean;
    busy?: boolean;
    disabled?: boolean;
    label?: string;
    onsave: () => void;
    action?: Action;
    secondary?: Snippet;
  } = $props();

  // The check shows for a beat right after a save, then hands over to the idle action.
  let flash = $state(false);
  let wasSaved = false;
  // Svelte transitions run in JS, so the global reduced-motion CSS rule does not reach them.
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  $effect(() => {
    if (saved && !wasSaved && !dirty) {
      flash = true;
      navigator.vibrate?.(12);
      const t = setTimeout(() => (flash = false), 900);
      wasSaved = saved;
      return () => clearTimeout(t);
    }
    wasSaved = saved;
  });
</script>

{#snippet done()}
  <span class="done action-fill" role="status" aria-label={t('common.saved')} in:scale={{ start: 0.9, duration: reduced ? 0 : 220, easing: cubicOut }}>
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
  </span>
{/snippet}

{#if dirty || flash || action}
  <!-- One bar that changes its button: above the exercise screen too, so unsaved set changes made there stay one tap from saving. -->
  <ActionBar
    layer={46}
    variant={dirty ? 'contrast' : action?.variant}
    icon={dirty ? 'check' : action?.icon}
    trailingIcon={dirty ? undefined : action?.trailingIcon}
    label={dirty ? (busy ? t('common.saving') : label) : action?.label}
    href={dirty ? undefined : action?.href}
    onclick={dirty ? onsave : action?.onclick}
    busy={dirty ? busy : action?.busy}
    disabled={dirty ? disabled : action?.disabled}
    children={!dirty && flash ? done : undefined}
    secondary={!dirty && !flash ? secondary : undefined}
  />
{/if}

<style>
  .done {
    display: grid;
    place-items: center;
    min-height: 56px;
    border-radius: var(--radius-pill);
    background: var(--ok);
    color: var(--ok-ink);
  }
  .done svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 2.6;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-dasharray: 24;
    stroke-dashoffset: 24;
    animation: draw 360ms 80ms var(--ease) forwards;
  }
  @keyframes draw {
    to {
      stroke-dashoffset: 0;
    }
  }
</style>
