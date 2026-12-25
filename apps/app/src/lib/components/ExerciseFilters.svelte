<script lang="ts">
  import { EQUIPMENT, EXERCISE_STYLES } from '@gym-up/contracts';
  import { t } from '#lib/i18n';
  import { FILTER_MUSCLES, type ExerciseFilter } from '#lib/exercise-filter';
  import { equipment, muscle, style } from '#lib/labels';
  import Icon from './Icon.svelte';
  import MuscleFigure from './MuscleFigure.svelte';
  import Select from './Select.svelte';

  /** Search box plus muscle and equipment chips, shared by the library and the exercise picker. */
  let { filter = $bindable(), autofocus = false, presentation = 'library' }: { filter: ExerciseFilter; autofocus?: boolean; presentation?: 'library' | 'picker' } = $props();

  let input = $state<HTMLInputElement>();
  $effect(() => {
    if (autofocus) input?.focus();
  });

  const styleOptions = $derived([
    { value: '', label: t('library.allStyles') },
    ...EXERCISE_STYLES.map((s) => ({ value: s, label: style(s) })),
  ]);
  const equipmentOptions = $derived([
    { value: '', label: t('library.allEquipment') },
    ...EQUIPMENT.map((e) => ({ value: e, label: equipment(e) })),
  ]);
</script>

<div class="filters">
  <label class="search">
    <Icon name="search" size={16} />
    <input bind:this={input} type="search" placeholder={t('library.search')} aria-label={t('library.search')} bind:value={filter.q} />
  </label>

  {#if presentation === 'picker'}
    <div class="picker-filters">
      <div class="muscle-label">{t('library.muscle')}</div>
      <div class="chips muscle-chips" role="group" aria-label={t('library.muscle')}>
        <button type="button" class="chip" class:on={!filter.muscle} aria-pressed={!filter.muscle} onclick={() => (filter.muscle = '')}>{t('programs.filterAll')}</button>
        {#each FILTER_MUSCLES as m (m)}
          <button type="button" class="chip" class:on={filter.muscle === m} aria-pressed={filter.muscle === m} onclick={() => (filter.muscle = filter.muscle === m ? '' : m)}>
            <MuscleFigure primary={m} size={14} />{muscle(m)}
          </button>
        {/each}
      </div>
      <div class="picker-selects">
        <div class="select-group"><span>{t('library.style')}</span><Select label={t('library.style')} options={styleOptions} bind:value={filter.style} /></div>
        <div class="select-group"><span>{t('library.equipment')}</span><Select label={t('library.equipment')} options={equipmentOptions} bind:value={filter.equipment} /></div>
      </div>
    </div>
  {:else}
    <!-- A collection is a training style, not equipment: each exercise keeps showing the gear it needs. -->
    <div class="chips" role="group" aria-label={t('library.style')}>
      <button type="button" class="chip" class:on={!filter.style} aria-pressed={!filter.style} onclick={() => (filter.style = '')}>{t('library.allStyles')}</button>
      {#each EXERCISE_STYLES as s (s)}
        <button type="button" class="chip" class:on={filter.style === s} aria-pressed={filter.style === s} onclick={() => (filter.style = filter.style === s ? '' : s)}>{style(s)}</button>
      {/each}
    </div>

    <div class="chips" role="group" aria-label={t('library.muscle')}>
      <button type="button" class="chip" class:on={!filter.muscle} aria-pressed={!filter.muscle} onclick={() => (filter.muscle = '')}>{t('programs.filterAll')}</button>
      {#each FILTER_MUSCLES as m (m)}
        <button type="button" class="chip" class:on={filter.muscle === m} aria-pressed={filter.muscle === m} onclick={() => (filter.muscle = filter.muscle === m ? '' : m)}><MuscleFigure primary={m} size={14} />{muscle(m)}</button>
      {/each}
    </div>

    <div class="chips" role="group" aria-label={t('library.equipment')}>
      <button type="button" class="chip" class:on={!filter.equipment} aria-pressed={!filter.equipment} onclick={() => (filter.equipment = '')}>{t('library.allEquipment')}</button>
      {#each EQUIPMENT as e (e)}
        <button type="button" class="chip" class:on={filter.equipment === e} aria-pressed={filter.equipment === e} onclick={() => (filter.equipment = filter.equipment === e ? '' : e)}>{equipment(e)}</button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .filters {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.5rem;
  }
  .search {
    position: relative;
    display: flex;
    align-items: center;
    color: var(--faint);
  }
  .search :global(svg) {
    position: absolute;
    left: min(0.85rem, 14px);
  }
  .search input {
    flex: 1;
    min-height: 44px;
    padding-left: min(2.5rem, 44px);
    text-overflow: ellipsis;
    border-radius: 999px;
  }
  .chips {
    display: flex;
    gap: 0.4rem;
    overflow-x: auto;
    margin: 0 -1rem;
    padding: 0 1rem;
    scrollbar-width: none;
  }
  .chips::-webkit-scrollbar {
    display: none;
  }
  .chips .chip {
    flex: none;
    min-height: 48px;
  }
  .picker-filters {
    display: grid;
    gap: 0.25rem;
  }
  .muscle-label {
    padding-left: 0.15rem;
    color: var(--muted);
    font-size: var(--t-xs);
    font-weight: 650;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  .muscle-chips {
    margin-top: -0.1rem;
  }
  .picker-selects {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  /* Side by side while both can be read; with large text each takes its own line. */
  .picker-selects .select-group {
    flex: 1 1 min(100%, 7.5rem);
  }
  .picker-selects .select-group:first-child {
    flex: 1.35 1 min(100%, 9rem);
  }
  .select-group {
    display: grid;
    min-width: 0;
    gap: 0.2rem;
    color: var(--muted);
    font-size: var(--t-xs);
  }
  .picker-selects :global(.trigger) {
    min-height: 48px;
    border-width: 1px;
    border-radius: var(--radius);
    background: var(--surface-hi);
    font-size: var(--t-xs);
  }
</style>
