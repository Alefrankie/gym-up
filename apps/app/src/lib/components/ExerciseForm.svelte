<script lang="ts" module>
  import Select from '#lib/components/Select.svelte';
  export interface ExerciseFormValue {
    name: string;
    primaryMuscle: string;
    secondaryMuscles: string[];
    equipment: string;
    exerciseType: string;
    styles: string[];
    /** Worked one side at a time: its sets log reps per side (DR-0040). */
    isUnilateral: boolean;
    instructions: string | null;
    videoUrl: string | null;
  }
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import { guardUnsaved } from '#lib/unsaved';
  import { t } from '#lib/i18n';
  import { EQUIPMENT, EXERCISE_STYLES, EXERCISE_TYPES, isWebUrl, MAX_SECONDARY_MUSCLES, MUSCLE_GROUPS, type LibraryExerciseDto } from '@gym-up/contracts';
  import { EQUIPMENT_LABELS, MUSCLE_LABELS, STYLE_LABELS, TYPE_LABELS } from '#lib/labels';

  let {
    initial,
    busy,
    error,
    submitLabel,
    onsubmit,
  }: {
    initial?: LibraryExerciseDto;
    busy: boolean;
    error: string | null;
    submitLabel: string;
    onsubmit: (value: ExerciseFormValue) => void;
  } = $props();

  const seed = untrack(() => initial);
  let name = $state(seed?.name ?? '');
  let primaryMuscle = $state<string>(seed?.primaryMuscle ?? 'chest');
  let secondary = $state<string[]>(seed?.secondaryMuscles ?? []);
  let equipment = $state<string>(seed?.equipment ?? 'dumbbell');
  let exerciseType = $state<string>(seed?.exerciseType ?? 'weight_reps');
  let styles = $state<string[]>(seed?.styles ?? []);
  let isUnilateral = $state(seed?.isUnilateral ?? false);
  let instructions = $state(seed?.instructions ?? '');
  let videoUrl = $state(seed?.videoUrl ?? '');

  function toggleSecondary(m: string) {
    secondary = secondary.includes(m) ? secondary.filter((x) => x !== m) : [...secondary, m];
  }

  // Opt-in: a bodyweight exercise is not calisthenics by itself, so the owner says which collections it joins.
  function toggleStyle(s: string) {
    styles = styles.includes(s) ? styles.filter((x) => x !== s) : [...styles, s];
  }

  const others = $derived(secondary.filter((m) => m !== primaryMuscle));

  /** "youtube.com/…" as people paste it: the address bar's https:// is implied. */
  function completeUrl() {
    const url = videoUrl.trim();
    videoUrl = !url || /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`;
  }

  /** Two spaces are not a name, and only web links are shared. */
  function validate(form: HTMLFormElement): boolean {
    const box = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
    box('name').setCustomValidity(name.trim().length < 2 ? t('exercise.nameShort') : '');
    box('video').setCustomValidity(videoUrl && !isWebUrl(videoUrl) ? t('exercise.videoInvalid') : '');
    return form.reportValidity();
  }

  const value = (): ExerciseFormValue => ({
    name,
    primaryMuscle,
    secondaryMuscles: others,
    equipment,
    exerciseType,
    styles,
    isUnilateral,
    instructions: instructions || null,
    videoUrl: videoUrl || null,
  });
  const untouched = JSON.stringify(value());
  // While it saves, the screen leaves by itself.
  guardUnsaved(() => !busy && JSON.stringify(value()) !== untouched);

  function submit(ev: SubmitEvent) {
    ev.preventDefault();
    if (busy) return;
    completeUrl();
    if (validate(ev.currentTarget as HTMLFormElement)) onsubmit(value());
  }
</script>

<!-- Checked on submit, in the app's language: the browser's own check would stop a link pasted without https://. -->
<form novalidate onsubmit={submit}>
  <label>{t('programs.name')} <input name="name" required maxlength="60" bind:value={name} oninput={(e) => e.currentTarget.setCustomValidity('')} /></label>
  <label>
    {t('exercise.primaryMuscle')}
    <Select bind:value={primaryMuscle} options={MUSCLE_GROUPS.map((m) => ({ value: m, label: MUSCLE_LABELS[m] }))} />
  </label>
  <fieldset>
    <legend class="muted">{t('exercise.secondaryMuscles', { n: MAX_SECONDARY_MUSCLES })}</legend>
    <div class="chips">
      {#each MUSCLE_GROUPS.filter((m) => m !== primaryMuscle) as m}
        <button type="button" class="chip" class:on={secondary.includes(m)} aria-pressed={secondary.includes(m)} disabled={others.length >= MAX_SECONDARY_MUSCLES && !secondary.includes(m)} onclick={() => toggleSecondary(m)}>
          {MUSCLE_LABELS[m]}
        </button>
      {/each}
    </div>
  </fieldset>
  <label>
    {t('library.equipment')}
    <Select bind:value={equipment} options={EQUIPMENT.map((e) => ({ value: e, label: EQUIPMENT_LABELS[e] }))} />
  </label>
  <label>
    {t('exercise.type')}
    <Select bind:value={exerciseType} options={EXERCISE_TYPES.map((ty) => ({ value: ty, label: TYPE_LABELS[ty] }))} />
  </label>
  <fieldset>
    <legend class="muted">{t('library.style')}</legend>
    <div class="chips">
      {#each EXERCISE_STYLES as s}
        <button type="button" class="chip" class:on={styles.includes(s)} aria-pressed={styles.includes(s)} onclick={() => toggleStyle(s)}>
          {STYLE_LABELS[s]}
        </button>
      {/each}
    </div>
  </fieldset>
  <fieldset>
    <legend class="muted">{t('exercise.sides')}</legend>
    <div class="chips">
      <button type="button" class="chip" class:on={isUnilateral} aria-pressed={isUnilateral} onclick={() => (isUnilateral = !isUnilateral)}>
        {t('exercise.unilateral')}
      </button>
    </div>
  </fieldset>
  <label>{t('exercise.instructions')} <textarea rows="4" maxlength="2000" bind:value={instructions}></textarea></label>
  <label>{t('exercise.videoUrl')} <input name="video" type="text" inputmode="url" autocapitalize="none" maxlength="300" bind:value={videoUrl} onchange={completeUrl} oninput={(e) => e.currentTarget.setCustomValidity('')} /></label>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <button class="primary" type="submit" disabled={busy} aria-busy={busy}>{submitLabel}</button>
</form>

<style>
  fieldset {
    border: 0;
    padding: 0;
    margin: 0;
  }
  legend {
    padding: 0;
    font-size: var(--t-sm);
    font-weight: 500;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-top: 0.4rem;
  }
  .chips .chip {
    cursor: pointer;
    font-weight: 500;
  }
</style>
