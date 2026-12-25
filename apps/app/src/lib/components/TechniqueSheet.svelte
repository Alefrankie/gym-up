<script lang="ts">
  import { isWebUrl, libraryExerciseDtoSchema, type LibraryExerciseDto } from '@gym-up/contracts';
  import { cachedGet } from '#lib/offline/cache';
  import { t } from '#lib/i18n';
  import { equipment, muscle } from '#lib/labels';
  import { movementFor } from '#lib/movement';
  import MovementFigure from './MovementFigure.svelte';
  import MuscleFigure from './MuscleFigure.svelte';
  import Sheet from './Sheet.svelte';

  /** "How to" for the exercise in hand (DR-0037): figure and muscles, numbered steps, tip and video. */
  let { exerciseId, name, onclose }: { exerciseId: string; name: string; onclose: () => void } = $props();

  let exercise = $state<LibraryExerciseDto | null>(null);
  let failed = $state(false);
  $effect(() => {
    const id = exerciseId;
    cachedGet(`/exercises/${id}`, libraryExerciseDtoSchema, { onCached: (c) => (exercise = c.data) })
      .then((r) => (exercise = r.data))
      .catch(() => (failed = !exercise));
  });

  // Instructions arrive as numbered lines; a line starting "Tip:"/"Consejo:" becomes the tip block.
  const lines = $derived(
    (exercise?.instructions ?? '')
      .split('\n')
      .map((s) => s.replace(/^\d+\.\s*/, '').trim())
      .filter(Boolean),
  );
  const movement = $derived(movementFor(exercise?.name, { primary: exercise?.primaryMuscle, equipment: exercise?.equipment }));
  const isTip =(s: string) => /^(tip|consejo)\s*:/i.test(s);
  const steps = $derived(lines.filter((s) => !isTip(s)));
  const tip = $derived(lines.find(isTip)?.replace(/^(tip|consejo)\s*:\s*/i, '') ?? null);
</script>

<Sheet title={t('exercise.howTo')} {onclose}>
  {#if exercise}
    <div class="hero">
      {#if movement}
        <MovementFigure {movement} size={112} animate />
      {:else}
        <MuscleFigure primary={exercise.primaryMuscle} secondary={exercise.secondaryMuscles} size={88} />
      {/if}
      <div class="who">
        <strong>{name}</strong>
        <div class="tags">
          <span class="tag"><i class="p"></i>{muscle(exercise.primaryMuscle)}</span>
          {#each exercise.secondaryMuscles as m (m)}<span class="tag"><i class="s"></i>{muscle(m)}</span>{/each}
          {#if exercise.equipment}<span class="tag">{equipment(exercise.equipment)}</span>{/if}
        </div>
      </div>
    </div>
    {#if steps.length}
      <ol class="steps">
        {#each steps as s, i (i)}<li><span class="n">{i + 1}</span><span>{s}</span></li>{/each}
      </ol>
    {:else}
      <p class="muted">{t('exercise.noSteps')}</p>
    {/if}
    {#if tip}
      <div class="tip"><b>{t('exercise.tip')}</b><span>{tip}</span></div>
    {/if}
    {#if isWebUrl(exercise.videoUrl)}
      <a class="video" href={exercise.videoUrl} target="_blank" rel="noopener noreferrer">▶ {t('exercise.watchVideo')}</a>
    {/if}
  {:else if failed}
    <p class="muted">{t('exercise.techniqueOffline')}</p>
  {:else}
    <div class="ph" role="status" aria-busy="true" aria-label={t('common.loading')}></div>
  {/if}
</Sheet>

<style>
  .hero {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 0.9rem;
    align-items: center;
    padding: 0.875rem;
    border-radius: var(--radius-card);
    background: radial-gradient(90% 120% at 0% 0%, rgb(var(--accent-rgb) / 0.2), transparent 60%), var(--surface);
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.28);
  }
  .who {
    display: grid;
    gap: 0.5rem;
  }
  .who strong {
    font-size: 1.25rem;
    font-weight: 600;
    line-height: 1.15;
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
  .tag {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    min-height: 28px;
    padding: 0 0.6rem;
    border-radius: 999px;
    background: var(--surface-hi);
    font-size: var(--t-sm);
  }
  .tag i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
  .tag i.p {
    background: var(--accent);
  }
  .tag i.s {
    background: var(--done-edge);
  }
  .steps {
    display: grid;
    gap: 0.5rem;
    margin: 0.875rem 0 0;
    padding: 0;
    list-style: none;
  }
  .steps li {
    display: grid;
    grid-template-columns: 32px 1fr;
    gap: 0.75rem;
    align-items: start;
    padding: 0.75rem;
    border-radius: var(--radius-lg);
    background: var(--surface);
  }
  .n {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--accent-soft);
    color: var(--accent-hi);
    font-weight: 600;
  }
  .tip {
    display: grid;
    gap: 0.25rem;
    margin-top: 0.75rem;
    padding: 0.75rem 0.875rem;
    border-radius: var(--radius-lg);
    background: color-mix(in oklab, var(--ember) 10%, var(--surface));
    box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--ember) 30%, transparent);
  }
  .tip b {
    color: var(--ember);
    font-size: var(--t-xs);
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .video {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 50px;
    margin-top: 0.75rem;
    border-radius: 999px;
    background: var(--surface-hi);
    color: var(--text);
    font-weight: 600;
    text-decoration: none;
  }
  .ph {
    height: 160px;
    border-radius: var(--radius-card);
    background: var(--surface-hi);
  }
</style>
