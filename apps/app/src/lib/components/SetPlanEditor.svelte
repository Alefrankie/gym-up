<script lang="ts">
  import { t } from '#lib/i18n';
  import { PROGRAM_LIMITS, type SetPlan, type SetType } from '@gym-up/contracts';
  import SetRows, { type SetRowItem } from './SetRows.svelte';
  import SectionHeader from './SectionHeader.svelte';
  import Icon from './Icon.svelte';
  import { coachSay } from '#lib/coach/coach.svelte';

  /** `last`: weights (kg) of the last session's working sets, to tease when a planned weight goes below them. */
  let {
    sets = $bindable(),
    unit = 'kg',
    last = [],
    onchange,
    title,
  }: { title: string; sets: SetPlan; unit?: 'kg' | 'lbs'; last?: number[]; onchange: () => void } = $props();

  const KG_PER_LB = 0.45359237;
  /** The plan stores kilos; the boxes show the user's unit. Empty means "no target weight". */
  const shown = (kg: number | undefined) => (kg === undefined ? '' : unit === 'lbs' ? Math.round((kg / KG_PER_LB) * 10) / 10 : kg);

  function setWeight(i: number, raw: string) {
    const v = raw.trim() === '' ? undefined : Math.max(0, Number(raw));
    const kg = v === undefined || Number.isNaN(v) ? undefined : unit === 'lbs' ? Math.round(v * KG_PER_LB * 10) / 10 : v;
    const { weight: _old, ...rest } = sets[i]!;
    sets[i] = kg === undefined ? rest : { ...rest, weight: kg };
    onchange();
  }

  function setReps(i: number, reps: number) {
    sets[i] = { ...sets[i]!, reps: Math.min(PROGRAM_LIMITS.maxReps, Math.max(1, reps)) };
    onchange();
  }

  /** Warm-ups always come first, in the order they were added; the rest keep their order. */
  function grouped(list: SetPlan): SetPlan {
    return [...list.filter((s) => s.type === 'warmup'), ...list.filter((s) => s.type !== 'warmup')];
  }

  function setType(i: number, type: SetType) {
    sets[i] = { ...sets[i]!, type };
    sets = grouped(sets);
    onchange();
  }

  /** Working sets are numbered 1, 2, 3… after the warm-ups. */
  const number = (i: number) => sets.slice(0, i + 1).filter((s) => s.type !== 'warmup').length;

  function add() {
    if (sets.length >= PROGRAM_LIMITS.maxSets) return;
    const last = sets[sets.length - 1];
    sets.push({
      reps: last?.reps ?? 10,
      type: last?.type === 'warmup' ? 'normal' : (last?.type ?? 'normal'),
      ...(last?.weight !== undefined && last.type !== 'warmup' ? { weight: last.weight } : {}),
    });
    onchange();
  }

  /** The plan as rows of the shared set table (the one the workout logs on). */
  const rows = $derived(sets.map((s, i): SetRowItem => ({ id: `${i}`, n: i + 1, cellN: number(i), type: s.type, reps: s.reps, weight: shown(s.weight) })));

  function remove(i: number) {
    if (sets.length <= 1) return;
    sets.splice(i, 1);
    onchange();
  }
</script>

<!-- Same header and table as the workout's "Sets" (DR-0037): title with "+ Add" on the right, no column captions. -->
<SectionHeader {title}>
  {#snippet action()}
    <button type="button" class="text-action" disabled={sets.length >= PROGRAM_LIMITS.maxSets} onclick={add}><Icon name="plus" size={16} /> {t('workout.addShort')}</button>
  {/snippet}
</SectionHeader>
<SetRows
  mode="plan"
  rows={rows}
  {unit}
  onremove={(r) => remove(r.n - 1)}
  onretype={(r, type) => setType(r.n - 1, type)}
  onreps={(r, input, phase) => {
    if (phase !== 'input') return;
    const v = Number(input.value);
    if (v >= 1) setReps(r.n - 1, v);
  }}
  onweight={(r, input, phase) => {
    const i = r.n - 1;
    if (phase === 'input') return setWeight(i, input.value.replace(',', '.'));
    if (phase !== 'change') return;
    const kg = sets[i]?.weight;
    const before = sets[i]?.type === 'warmup' ? undefined : (last[number(i) - 1] ?? last.at(-1));
    if (kg !== undefined && kg > 0 && before !== undefined && kg < before) coachSay('weightDrop', { weight: `${shown(kg)} ${unit}` });
  }}
/>
