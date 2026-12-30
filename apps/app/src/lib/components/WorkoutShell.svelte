<script lang="ts">
  import LoadError from '#lib/components/LoadError.svelte';
  import BackLink from '#lib/components/BackLink.svelte';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onDestroy, onMount, untrack, type Snippet } from 'svelte';
  import { askConfirm } from '#lib/confirm.svelte';
  import { cancelWorkoutById } from '#lib/offline/start-workout';
  import { isBusy } from '#lib/new-day';
  import { sync } from '#lib/offline/sync.svelte';
  import { restTimer } from '#lib/offline/rest.svelte';
  import { setClock } from '#lib/offline/set-clock.svelte';
  import { WorkoutView } from '#lib/offline/workout-view.svelte';
  import { provideWorkoutView } from '#lib/offline/workout-context';
  import { t } from '#lib/i18n';
  import { coachLine } from '#lib/coach/coach.svelte';
  import { releaseTinyAsr } from '#lib/tinyasr/engine';
  import { coachVoice } from '#lib/coach/voice.svelte';
  import { startWorkoutNotification, cancelWorkoutNotification } from '#lib/notify';

  let { id, children }: { id: string; children: Snippet } = $props();

  // The layout keys this component on the workout id, so the id never changes during its life.
  // svelte-ignore state_referenced_locally
  const view = new WorkoutView(id);
  provideWorkoutView(view);

  onMount(() => {
    void view.init((newId) => {
      // The server answered the start command with another workout of the day: keep the same screen, new id.
      void goto(page.url.pathname.replace(id, newId), { replaceState: true });
    });

    let scheduled = false;
    let away = false;
    let leftAt = 0;
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        away = true;
        leftAt = Date.now();
        // The rest timer already owns Android's one scheduled voice alarm.
        if (!coachVoice.enabled || !coachVoice.inApp || restTimer.seconds > 0 || setClock.row || !view.live) return;
        const line = coachLine('leftApp');
        if (line) void coachVoice.scheduleAt(line.text, line.locale, Date.now() + 2500).then((ok) => {
          if (ok && away) scheduled = true;
          else if (ok) void coachVoice.cancelScheduled();
        });
        return;
      }

      // Back after a while: the tablet may have gone on with it. A number half typed is not touched.
      if (away && Date.now() - leftAt > 5000 && !isBusy()) view.catchUp();
      away = false;
      if (scheduled) {
        scheduled = false;
        void coachVoice.cancelScheduled();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (scheduled) void coachVoice.cancelScheduled();
    };
  });
  $effect(() => {
    const snap = view.snap;
    if (!snap) return;
    if (!view.live) void cancelWorkoutNotification(snap.startedAt);
    else void startWorkoutNotification(snap.startedAt);
  });
  // Deleted on another device while it was open here: from then on no set could be saved. The person decides.
  let asking = false;
  /** Kept once, but the server will not take it (its routine is gone, say): asking again would lead nowhere. */
  const refused = () => sync.failed.some((f) => f.command.type === 'start-workout' && f.command.id === id);
  $effect(() => {
    if (sync.failed.some((f) => f.status === 404 && 'workoutId' in f.command && f.command.workoutId === id)) untrack(() => asking || refused() || view.catchUp());
  });
  $effect(() => {
    if (view.gone) untrack(() => asking || refused() || void decide());
  });
  async function decide() {
    asking = true;
    // Closing the dialog keeps the workout: nothing is lost by accident.
    const remove = await askConfirm({ title: t('workout.goneTitle'), message: t('workout.goneAsk'), confirmLabel: t('workout.goneRemove'), cancelLabel: t('workout.goneKeep') });
    if (!remove) {
      await view.saveAgain();
      asking = false;
      return;
    }
    await cancelWorkoutById(id);
    await goto('/dashboard', { replaceState: true });
  }
  onDestroy(() => {
    view.destroy();
    // The voice recogniser holds about 115 MB: it stays loaded during the workout only.
    releaseTinyAsr();
    if (view.snap) void cancelWorkoutNotification(view.snap.startedAt);
  });
</script>

<main>
  {#if !view.snap}
    <!-- The way out is there from the start: a slow or failed load must not hold anyone on an empty screen. -->
    <BackLink href="/dashboard" label={t('nav.home')} />
  {/if}
  {#if view.error}<LoadError message={view.error} retry={!view.snap && view.error !== t('api.workoutGone')} />{/if}
  {#if !view.snap && !view.error}<Skeleton rows={6} />{/if}
  {#if view.snap}{@render children()}{/if}
</main>

<style>
</style>
