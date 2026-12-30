<script lang="ts">
  import type { PersonalRecordDto } from '@gym-up/contracts';
  import { localDay, shortDay } from '#lib/dates';
  import { exerciseName } from '#lib/exercise-name';
  import { t, tn } from '#lib/i18n';
  import { readable, toDisplay, weightText, weightUnit } from '#lib/weight';
  import { clock } from '#lib/timed';
  import ExerciseThumb from './ExerciseThumb.svelte';
  import SectionHeader from './SectionHeader.svelte';

  /**
   * The best set of each exercise (DR-0020), the latest record first; a mark beaten in the last week says so.
   * Shows a few and the rest on demand. Each row opens the exercise's progress.
   */
  let { records }: { records: PersonalRecordDto[] } = $props();

  const FEW = 5;
  let all = $state(false);
  const shown = $derived(all ? records : records.slice(0, FEW));
  const unit = $derived(weightUnit());
  const weekAgo = localDay(new Date(Date.now() - 7 * 86_400_000));

  /** An estimate reads as one: to the half kilo or pound. */
  const estimate = (kg: number) => weightText(Math.round(toDisplay(kg, unit) * 2) / 2);
</script>

<section aria-labelledby="records-title">
  <SectionHeader id="records-title" title={t('progress.records')} subtitle={t('progress.recordsHint')} />
  <ul id="records-list" class="list">
    {#each shown as r (r.exerciseId)}
      <li>
        <a href={`/progress/${encodeURIComponent(r.exerciseId)}`}>
          <ExerciseThumb name={r.name} primary={r.muscleGroup} equipment={r.equipment ?? undefined} size={44} />
          <span class="line">
          <span class="grow">
            <strong>{exerciseName(r.name)}</strong>
            <span class="muted">
              {#if r.improved && r.date > weekAgo}<span class="badge">{t('progress.recordNew')}</span>{' '}{:else}{shortDay(r.date)}{#if r.e1rm !== null && r.reps > 1}{' · '}{/if}{/if}{#if r.e1rm !== null && r.reps > 1}{t('progress.oneRepMax', { weight: estimate(r.e1rm), unit })}{/if}
            </span>
          </span>
          <span class="best">
            {#if r.seconds && r.weight === 0}<b>{clock(r.seconds)}</b>{:else if r.weight > 0}<b>{weightText(readable(r.weight, unit))}<small>{unit}</small></b><span>× {r.seconds ? clock(r.seconds) : r.reps}</span>{:else}<b>{r.reps}</b><span>{tn('progress.repsUnit', r.reps)}</span>{/if}
          </span>
          </span>
        </a>
      </li>
    {/each}
  </ul>
  {#if records.length > FEW}
    <button type="button" class="more" aria-expanded={all} aria-controls="records-list" onclick={() => (all = !all)}>{all ? t('progress.recordsFewer') : t('progress.recordsAll', { n: records.length })}</button>
  {/if}
</section>

<style>
  /* The figure goes under the name when large text leaves no room beside it. */
  .line {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem 0.7rem;
  }
  .line .grow {
    flex: 1 1 5.5rem;
  }
  .best {
    flex: none;
    display: grid;
    justify-items: end;
    margin-left: auto;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
  }
  .best b {
    color: var(--ember);
    font-size: var(--t-lg);
    font-weight: 600;
  }
  .best small {
    margin-left: 0.2rem;
    color: var(--muted);
    font-size: var(--t-xs);
    font-weight: 500;
  }
  .best span {
    color: var(--muted);
    font-size: var(--t-sm);
  }
  .more {
    width: 100%;
    margin: -0.25rem 0 1rem;
  }
</style>
