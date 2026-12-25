<script lang="ts">
  import { t } from '#lib/i18n';
  import { parseWeight, toDisplay, toKg, weightText } from '#lib/weight';
  import { PROGRAM_LIMITS, type SetPlan, type SetType } from '@gym-up/contracts';
  import { clock, isTimed, parseClock, plannedSeconds } from '#lib/timed';
  import { retypePlanned, warmupSet } from '#lib/warmup';
  import SetRows, { type SetRowItem } from './SetRows.svelte';
  import SectionHeader from './SectionHeader.svelte';
  import Icon from './Icon.svelte';
  import { coachSay } from '#lib/coach/coach.svelte';

  /**
   * `last`: weights (kg) of the last session's working sets, to tease when a planned weight goes below them.
   * `bar`: weight of the bar in `unit`, 0 without one; no warm-up is suggested under it.
   */
  let {
    sets = $bindable(),
    unit = 'kg',
    last = [],
    bar = 0,
    onchange,
    title,
    type: measure,
  }: { title: string; /** How the exercise is measured: by time, its sets ask for one instead of reps. */ type?: string; sets: SetPlan; unit?: 'kg' | 'lbs'; last?: number[]; bar?: number; onchange: () => void } = $props();

  /** The plan stores kilos; the boxes show the user's unit. Empty means "no target weight". */
  const shown = (kg: number | undefined) => (kg === undefined ? '' : toDisplay(kg, unit));

  function setWeight(i: number, raw: string) {
    const v = parseWeight(raw, unit);
    if (v === null && raw.trim() !== '') return; // a slip keeps the last good weight; an empty box clears it
    const kg = v === null ? undefined : toKg(v, unit);
    const { weight: _old, ...rest } = sets[i]!;
    sets[i] = kg === undefined ? rest : { ...rest, weight: kg };
    onchange();
  }

  const timed = $derived(isTimed(measure));

  function setSeconds(i: number, seconds: number) {
    sets[i] = { ...sets[i]!, seconds };
    onchange();
  }

  function setReps(i: number, reps: number) {
    sets[i] = { ...sets[i]!, reps };
    onchange();
  }

  function setType(i: number, type: SetType) {
    sets = retypePlanned(sets, i, type);
    onchange();
  }

  /** Working sets are numbered 1, 2, 3… after the warm-ups. */
  const number = (i: number) => sets.slice(0, i + 1).filter((s) => s.type !== 'warmup').length;

  function add() {
    if (sets.length >= PROGRAM_LIMITS.maxSets) return;
    const last = sets[sets.length - 1];
    sets.push({
      reps: last?.reps ?? 10,
      ...(timed ? { seconds: plannedSeconds(measure, last) } : {}),
      type: last?.type === 'warmup' ? 'normal' : (last?.type ?? 'normal'),
      ...(last?.weight !== undefined && last.type !== 'warmup' ? { weight: last.weight } : {}),
    });
    onchange();
  }

  /** The weight an empty warm-up will start with in the workout; none where no load climbs or no working weight is known. */
  function hint(i: number): string | undefined {
    if (sets[i]!.type !== 'warmup' || timed || measure === 'bodyweight_reps') return undefined;
    const working = sets.find((s) => s.type !== 'warmup')?.weight ?? last[0];
    if (!working) return undefined;
    return weightText(warmupSet(toDisplay(working, unit), sets.slice(0, i).filter((s) => s.type === 'warmup').length, unit, bar).weight);
  }

  /** The plan as rows of the shared set table (the one the workout logs on). */
  const rows = $derived(sets.map((s, i): SetRowItem => ({ id: `${i}`, n: i + 1, cellN: number(i), type: s.type, reps: timed ? clock(plannedSeconds(measure, s)) : s.reps, weight: shown(s.weight), weightHint: hint(i) })));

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
  {timed}
  unweighted={measure === 'distance_duration'}
  onremove={(r) => remove(r.n - 1)}
  onretype={(r, type) => setType(r.n - 1, type)}
  onreps={(r, input, phase) => {
    const i = r.n - 1;
    if (timed) {
      // Read when the box is left: half a time ("1:") is not one yet.
      if (phase !== 'blur') return;
      const seconds = parseClock(input.value, measure);
      if (seconds !== null && seconds !== plannedSeconds(measure, sets[i])) setSeconds(i, seconds);
      input.value = clock(plannedSeconds(measure, sets[i]));
      return;
    }
    const v = Number(input.value);
    if (phase === 'input' && Number.isInteger(v) && v >= 1 && v <= PROGRAM_LIMITS.maxReps) setReps(i, v);
    if (phase === 'blur') input.value = String(sets[i]!.reps);
  }}
  onweight={(r, input, phase) => {
    const i = r.n - 1;
    if (phase === 'input') return setWeight(i, input.value);
    if (phase === 'blur') {
      const kept = sets[i]?.weight;
      input.value = kept === undefined ? '' : weightText(toDisplay(kept, unit));
    }
    if (phase !== 'change') return;
    const kg = sets[i]?.weight;
    const before = sets[i]?.type === 'warmup' ? undefined : (last[number(i) - 1] ?? last.at(-1));
    if (kg !== undefined && kg > 0 && before !== undefined && kg < before) coachSay('weightDrop', { weight: `${weightText(Number(shown(kg)))} ${unit}` });
  }}
/>
