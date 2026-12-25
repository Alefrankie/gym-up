<script lang="ts">
  import { untrack } from 'svelte';
  import { t, tn } from '#lib/i18n';
  import type { WorkoutView } from '#lib/offline/workout-view.svelte';
  import { bodyWeightKg, estimateKcal, formatDuration, hoursMinutes, knownBodyWeightKg, restStats, saveBodyWeightKg } from '#lib/workout-math';
  import { bodyLimits, bodyToDisplay, bodyToKg } from '#lib/weight';
  import Icon from './Icon.svelte';
  import SessionStats from './SessionStats.svelte';
  import Sheet from './Sheet.svelte';

  /**
   * Last stop before saving a workout: warns about sets left undone, lets the real duration be set
   * (past days and forgotten timers) and shows what the session added up to, calories included.
   */
  let { view, onclose }: { view: WorkoutView; onclose: () => void } = $props();

  const d = untrack(() => view.duration);
  const suggested = hoursMinutes(d.suggestedSeconds);
  let hours = $state(suggested[0]);
  let minutes = $state(suggested[1]);
  // Shown in the unit of the workout, stored in kg. Empty until the person gives one; the estimate is only a placeholder.
  const known = knownBodyWeightKg();
  const shownBody = untrack(() => (known === null ? null : bodyToDisplay(known, view.unit)));
  let body = $state<number | null>(shownBody);
  const typedKg = $derived(bodyToKg(Number(body) || 0, view.unit));
  // Half-typed or impossible (the API takes 25 to 300 kg): the last known weight stands.
  const bodyValid = $derived(typedKg >= 25 && typedKg <= 300);
  const bodyKg = $derived(bodyValid && body !== shownBody ? typedKg : bodyWeightKg());

  const seconds = $derived(Math.max(0, (Number(hours) || 0) * 3600 + (Number(minutes) || 0) * 60));
  const rows = $derived(Object.values(view.snap?.rows ?? {}).filter((r) => r.completed));
  const volume = $derived(view.volume);
  const kcal = $derived(estimateKcal(seconds, bodyKg));
  const fmt = formatDuration;

  const MAX_SECONDS = 6 * 3600;
  /** Longer than 6 h is a forgotten timer: the API keeps 6 h, so the boxes say it. */
  function capTime() {
    if (seconds > MAX_SECONDS) [hours, minutes] = [6, 0];
  }

  function useClock() {
    if (d.clockSeconds == null) return;
    [hours, minutes] = hoursMinutes(d.clockSeconds);
  }

  async function save() {
    if (bodyValid && body !== shownBody) void saveBodyWeightKg(typedKg);
    // The clock as it is needs no correction; anything else is sent as the real duration.
    const changed = d.clockSeconds == null || Math.abs(seconds - d.clockSeconds) > 60;
    if (await view.finish(changed ? Math.max(60, seconds) : undefined)) onclose();
  }
</script>

<Sheet title={view.snap?.editing ? t('finish.save') : t('workout.finish')} {onclose}>
  {#if view.pendingSets > 0}
    <p class="warn" role="alert">
      <Icon name="alert" size={18} />
      <span>{tn('finish.pending', view.pendingSets)}</span>
    </p>
  {/if}

  <section>
    <h3>{t('finish.duration')}</h3>
    {#if d.clockSeconds == null}
      <p class="muted hint">{t('finish.pastDay')}</p>
    {:else if d.doubtful}
      <p class="muted hint">{t('finish.forgot', { clock: fmt(d.clockSeconds), suggested: fmt(d.suggestedSeconds) })}</p>
    {/if}
    <div class="time">
      <label><input type="number" inputmode="numeric" min="0" max="6" bind:value={hours} onchange={capTime} /><span>h</span></label>
      <label><input type="number" inputmode="numeric" min="0" max="59" step="5" bind:value={minutes} onchange={capTime} /><span>min</span></label>
      {#if d.doubtful && d.clockSeconds != null && d.clockSeconds <= MAX_SECONDS}
        <button type="button" class="chip" onclick={useClock}>{t('finish.useClock', { clock: fmt(d.clockSeconds) })}</button>
      {/if}
    </div>
  </section>

  <!-- The duration is in the boxes above. -->
  <SessionStats sets={rows.length} {volume} reps={view.totalReps} timed={view.totalSeconds} distanceM={view.totalDistanceM} unit={view.unit} {kcal} records={view.records} rest={restStats(rows.map((r) => r.doneAt))} />
  <label class="body muted">
    {t('finish.bodyWeight')}
    <input type="number" inputmode="decimal" min={bodyLimits(view.unit).min} max={bodyLimits(view.unit).max} step="0.1" placeholder={String(Math.round(bodyToDisplay(bodyWeightKg(), view.unit)))} bind:value={body} />
    {view.unit}
  </label>

  {#if view.error}<p class="error" role="alert">{view.error}</p>{/if}
  <button class="primary" disabled={view.finishing || seconds < 60} onclick={save}>
    <Icon name="check" size={18} /> {view.finishing ? t('workout.finishing') : t('finish.save')}
  </button>
</Sheet>

<style>
  .warn {
    display: flex;
    gap: 0.6rem;
    align-items: flex-start;
    margin: 0 0 1rem;
    padding: 0.75rem 0.9rem;
    border-radius: var(--radius);
    background: var(--surface-hi);
    color: var(--ember);
    line-height: 1.4;
  }
  .warn span {
    color: var(--text);
  }
  h3 {
    margin: 0 0 0.3rem;
    font-size: var(--t-sm);
    color: var(--muted);
    font-weight: 500;
  }
  .hint {
    margin: 0 0 0.5rem;
    font-size: var(--t-sm);
    line-height: 1.4;
  }
  .time {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }
  .time label {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }
  .time input {
    width: 4.5rem;
    min-height: 48px;
    text-align: center;
    font-size: var(--t-lg);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  /* The global .chip look; only the tap target is taller here (a primary action in the sheet). */
  .chip {
    min-height: 40px;
  }
  .body {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin: 0 0 1rem;
    font-size: var(--t-xs);
  }
  .body input {
    width: 5.5rem;
    min-height: 36px;
    padding: 0.2rem 0.4rem;
    text-align: center;
    font-size: var(--t-sm);
  }
  .primary {
    width: 100%;
  }
</style>
