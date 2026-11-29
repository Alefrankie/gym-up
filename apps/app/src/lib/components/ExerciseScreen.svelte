<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte';
  import ExerciseInfo from './ExerciseInfo.svelte';
  import RecentSessions from './RecentSessions.svelte';
  import { session } from '#lib/session';
  import type { IconName } from './Icon.svelte';
  import Overlay from './Overlay.svelte';
  import OverflowMenu from './OverflowMenu.svelte';

  /**
   * One exercise on its own screen, over the current one: what it is and how to do it in the middle,
   * the screen's own settings (e.g. the sets of a routine) underneath. Back closes it.
   */
  let {
    title,
    exercise,
    actions = [],
    onclose,
    children,
  }: {
    title: string;
    exercise: ComponentProps<typeof ExerciseInfo>['exercise'];
    actions?: { label: string; icon: IconName; danger?: boolean; onselect: () => void }[];
    onclose: () => void;
    children?: Snippet;
  } = $props();
</script>

<Overlay {title} hideTitle {onclose}>
  {#snippet trailing()}{#if actions.length}<OverflowMenu items={actions} />{:else}<span></span>{/if}{/snippet}
  <ExerciseInfo {exercise} name={title} />
  {#if children}
    <section class="settings">
      {@render children()}
    </section>
  {/if}
  <RecentSessions exerciseId={exercise.id} unit={session.user?.weightUnit ?? 'kg'} />
</Overlay>

<style>
  .settings {
    /* No card of its own: the content (e.g. the set table) brings its own surface, as on the workout screen. */
    margin-top: 0.5rem;
  }
  /* The caller's content opens the card: no heading margin on top of its padding. */
  .settings > :global(:first-child) {
    margin-top: 0;
  }
  /* Read-only callers pass content that renders nothing: no empty card. */
  .settings:not(:has(*)) {
    display: none;
  }
</style>
