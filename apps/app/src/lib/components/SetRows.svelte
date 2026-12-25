<script lang="ts" module>
  import type { SetType } from '@gym-up/contracts';

  export interface SetRowDrop {
    id: string;
    reps: number;
    weight: number;
    completed?: boolean;
  }
  export interface SetRowItem {
    /** Stable key of the row. */
    id: string;
    /** The set's number in the caller's terms (log: the workout set number; plan: its index + 1). */
    n: number;
    /** Number the type cell shows and its menu uses. */
    cellN: number;
    type: SetType | undefined;
    /** Text of the mark (number or C/D/F); the type cell's own text when omitted. */
    mark?: string | number;
    reps: number | string;
    /** Log, unilateral exercise split by side (DR-0040): the right side; `reps` is then the left. */
    repsRight?: number | string;
    weight: number | string;
    /** Plan: what the workout will suggest while the weight is empty. */
    weightHint?: string;
    done?: boolean;
    active?: boolean;
    /** Log: the drops of a drop set. */
    drops?: SetRowDrop[];
    /** The row has no data yet: it keeps its place but renders nothing. */
    hidden?: boolean;
  }
  export type FieldPhase = 'input' | 'blur' | 'change';
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { t } from '#lib/i18n';
  import { weightText } from '#lib/weight';
  import Icon from './Icon.svelte';
  import RestCountdown from './RestCountdown.svelte';
  import SetTypeCell from './SetTypeCell.svelte';
  import SortableRows from './SortableRows.svelte';

  /**
   * The one set table (DR-0037, validated on the workout exercise screen): sets in one rounded block with hairline
   * dividers, a 4-column row of coloured set mark, reps, weight and a trailing control.
   * - `mode="log"` (live workout): tapping the mark or the round check ticks the set; done/active states, drops,
   *   the inline rest countdown, swipe to remove and drag to reorder.
   * - `mode="plan"` (routine editor): editable reps and target weight, a trailing remove x, and an "Add set" row.
   * Field changes go back through `onreps` / `onweight` with the input and the phase, so callers keep their own parsing.
   */
  let {
    mode,
    rows,
    unit,
    heads,
    disabled = false,
    bodyweight = false,
    split = false,
    timed = false,
    unweighted = false,
    distance,
    restAfter = null,
    maxDrops = 0,
    addLabel,
    addDisabled = false,
    onactivate,
    onretype,
    onreps,
    onrepsright,
    onweight,
    onremove,
    onreorder,
    onadd,
    ondrop,
    ondropcheck,
    ondropremove,
    onadddrop,
    under,
  }: {
    mode: 'log' | 'plan';
    rows: SetRowItem[];
    unit: string;
    /** Column captions (set, reps, weight); none when omitted. */
    heads?: [string, string, string];
    disabled?: boolean;
    /** Log: the weight box is the weight added to the body. */
    bodyweight?: boolean;
    /** Log, unilateral exercise: the reps cell holds a left and a right box (DR-0040). */
    split?: boolean;
    /** The exercise is done by time: the reps cell holds a clock ("0:45"). */
    timed?: boolean;
    /** Nothing is lifted (treadmill, bike): no weight cell. */
    unweighted?: boolean;
    /** Cardio: the weight cell holds how far instead, in this unit ("km"). It may stay empty. */
    distance?: string;
    /** Log: `n` of the row the rest countdown sits under. */
    restAfter?: number | null;
    maxDrops?: number;
    addLabel?: string;
    addDisabled?: boolean;
    onactivate?: (row: SetRowItem) => void;
    onretype: (row: SetRowItem, type: SetType) => void;
    onreps: (row: SetRowItem, input: HTMLInputElement, phase: FieldPhase) => void;
    /** Log, `split`: the right-side box; `onreps` then carries the left side. */
    onrepsright?: (row: SetRowItem, input: HTMLInputElement, phase: FieldPhase) => void;
    onweight: (row: SetRowItem, input: HTMLInputElement, phase: FieldPhase) => void;
    /** Log: swipe to remove (omit to forbid). Plan: the trailing x, disabled with a single set. */
    onremove?: (row: SetRowItem) => void;
    onreorder?: (rows: SetRowItem[]) => void;
    onadd?: () => void;
    ondrop?: (row: SetRowItem, i: number, field: 'reps' | 'weight', input: HTMLInputElement, phase: FieldPhase) => void;
    ondropcheck?: (row: SetRowItem, i: number) => void;
    ondropremove?: (row: SetRowItem, i: number) => void;
    onadddrop?: (row: SetRowItem) => void;
    /** Log: a line of its own under a set, e.g. its stopwatch. */
    under?: Snippet<[SetRowItem]>;
  } = $props();

  const log = $derived(mode === 'log');
  const field = (fn: (input: HTMLInputElement) => void) => (e: Event) => fn(e.currentTarget as HTMLInputElement);
  const select = (e: FocusEvent) => (e.currentTarget as HTMLInputElement).select();
  const toggleLabel = (row: SetRowItem) => (row.done ? t('workout.uncheckSet', { n: row.n }) : t('workout.checkSet', { n: row.n }));
</script>

<div class="table" class:unweighted role="group" aria-label={t('workout.sets')}>
  {#if heads}<div class="heads">
    <span>{heads[0]}</span>
    <span>{heads[1]}</span>
    {#if !unweighted}<span>{heads[2]}</span>{/if}
    <span></span>
  </div>{/if}
  <SortableRows
    items={rows}
    key={(r) => r.id}
    disabled={disabled || !log || !onreorder}
    onreorder={(next) => onreorder?.(next)}
    onremove={log ? onremove : undefined}
  >
    {#snippet row(r)}
      {#if !r.hidden}
        <div class="set" class:done={r.done} class:active={r.active}>
          {#if log}
            <SetTypeCell
              n={r.cellN}
              type={r.type}
              triggerClass="mark"
              {disabled}
              onactivate={() => onactivate?.(r)}
              onpick={(type) => onretype(r, type)}
            >{r.mark}</SetTypeCell>
          {:else}
            <SetTypeCell n={r.cellN} type={r.type} triggerClass="mark" {disabled} onpick={(type) => onretype(r, type)} />
          {/if}
          {#if log && split}
            <span class="cellwrap sides">
              <label class="side">
                <span class="side-k" aria-hidden="true">{t('workout.sideLeftShort')}</span>
                <input
                  type="text"
                  inputmode="numeric"
                  value={r.reps}
                  onfocus={select}
                  oninput={field((el) => onreps(r, el, 'input'))}
                  onblur={field((el) => onreps(r, el, 'blur'))}
                  onchange={field((el) => onreps(r, el, 'change'))}
                  {disabled}
                  aria-label={t('workout.setRepsLeft', { n: r.n })}
                />
              </label>
              <label class="side">
                <span class="side-k" aria-hidden="true">{t('workout.sideRightShort')}</span>
                <input
                  type="text"
                  inputmode="numeric"
                  value={r.repsRight ?? r.reps}
                  onfocus={select}
                  oninput={field((el) => onrepsright?.(r, el, 'input'))}
                  onblur={field((el) => onrepsright?.(r, el, 'blur'))}
                  onchange={field((el) => onrepsright?.(r, el, 'change'))}
                  {disabled}
                  aria-label={t('workout.setRepsRight', { n: r.n })}
                />
              </label>
            </span>
          {:else}
            <span class="cellwrap">
              <input
                type="text"
                inputmode="numeric"
                value={r.reps}
                onfocus={select}
                oninput={field((el) => onreps(r, el, 'input'))}
                onblur={field((el) => onreps(r, el, 'blur'))}
                onchange={field((el) => onreps(r, el, 'change'))}
                {disabled}
                aria-label={timed ? t('workout.setTime', { n: r.n }) : log ? t('workout.setReps', { n: r.n }) : t('plan.setReps', { n: r.n })}
              />
            </span>
          {/if}
          {#if !unweighted}<span class="cellwrap">
            <input
              type="text"
              inputmode="decimal"
              value={typeof r.weight === 'number' ? weightText(r.weight) : r.weight}
              placeholder={log && !distance ? undefined : (r.weightHint ?? '–')}
              onfocus={select}
              oninput={field((el) => onweight(r, el, 'input'))}
              onblur={field((el) => onweight(r, el, 'blur'))}
              onchange={field((el) => onweight(r, el, 'change'))}
              {disabled}
              aria-label={distance
                ? t('workout.setDistance', { n: r.n, unit: distance })
                : log
                ? bodyweight
                  ? t('workout.setAddedWeight', { n: r.n, unit })
                  : t('workout.setWeight', { n: r.n, unit })
                : t('plan.setWeight', { n: r.n, unit })}
            />
          </span>{/if}
          {#if log}
            <button type="button" class="chk" class:on={r.done} {disabled} aria-pressed={r.done} aria-label={toggleLabel(r)} onclick={() => onactivate?.(r)}>{#if r.done}<Icon name="check" size={16} />{/if}</button>
          {:else}
            <button type="button" class="del" disabled={disabled || rows.length <= 1 || !onremove} aria-label={t('plan.removeSet', { n: r.n })} onclick={() => onremove?.(r)}><Icon name="x" size={18} /></button>
          {/if}
        </div>
        {#if log}{@render under?.(r)}{/if}
        {#if log && restAfter === r.n}<div class="inrest"><RestCountdown inline /></div>{/if}
        {#if log && r.type === 'drop'}
          {#each r.drops ?? [] as d, i (d.id)}
            <div class="set drop" class:done={d.completed}>
              {#if disabled}
                <span class="drop-mark" aria-hidden="true">↳</span>
              {:else}
                <button type="button" class="drop-mark" onclick={() => ondropremove?.(r, i)} aria-label={t('workout.removeDrop', { n: r.n, i: i + 1 })}>↳<Icon name="x" size={12} /></button>
              {/if}
              <input
                type="text"
                inputmode="numeric"
                value={d.reps}
                onfocus={select}
                oninput={field((el) => ondrop?.(r, i, 'reps', el, 'input'))}
                onblur={field((el) => ondrop?.(r, i, 'reps', el, 'blur'))}
                onchange={field((el) => ondrop?.(r, i, 'reps', el, 'change'))}
                {disabled}
                aria-label={t('workout.dropReps', { n: r.n, i: i + 1 })}
              />
              <input
                type="text"
                inputmode="decimal"
                value={weightText(d.weight)}
                onfocus={select}
                oninput={field((el) => ondrop?.(r, i, 'weight', el, 'input'))}
                onblur={field((el) => ondrop?.(r, i, 'weight', el, 'blur'))}
                onchange={field((el) => ondrop?.(r, i, 'weight', el, 'change'))}
                {disabled}
                aria-label={t('workout.dropWeight', { n: r.n, i: i + 1, unit })}
              />
              <button
                type="button"
                class="check"
                {disabled}
                onclick={() => ondropcheck?.(r, i)}
                aria-label={d.completed ? t('workout.uncheckDrop', { n: r.n, i: i + 1 }) : t('workout.checkDrop', { n: r.n, i: i + 1 })}
              ><Icon name="check" size={18} /></button>
            </div>
          {/each}
          {#if !disabled && (r.drops?.length ?? 0) < maxDrops}
            <button type="button" class="adddrop" onclick={() => onadddrop?.(r)}><Icon name="plus" size={14} /> {t('workout.addDrop')}</button>
          {/if}
        {/if}
      {/if}
    {/snippet}
  </SortableRows>
  {#if !log && onadd}
    <button type="button" class="add-row" disabled={disabled || addDisabled} onclick={onadd}><Icon name="plus" size={16} /> {addLabel}</button>
  {/if}
</div>

<style>
  /* The value, sized to its cell (`cqi`): with large text a figure shrinks to fit instead of losing digits. */
  .cellwrap {
    container-type: inline-size;
    display: grid;
    gap: 0.15rem;
    justify-items: stretch;
  }
  /* Unilateral split (DR-0040): left and right boxes share the reps column, each with its side letter. */
  .cellwrap.sides {
    grid-template-columns: 1fr 1fr;
    gap: 0.25rem;
  }
  .side {
    position: relative;
    display: grid;
    min-width: 0;
  }
  .side-k {
    position: absolute;
    top: 0.2rem;
    left: 0.4rem;
    color: var(--muted);
    font-size: var(--t-xs);
    font-weight: 600;
    pointer-events: none;
  }
  .table .set .side input {
    min-width: 0;
    padding: 0 min(0.25rem, 4px);
    font-size: min(var(--t-lg), 24cqi);
  }
  /* Variant 3: sets in one block with hairline dividers; the set in hand is tinted, its boxes framed. */
  .table :global(.rows),
  .table > :global(ul) {
    border-radius: var(--radius-card);
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line);
    overflow: hidden;
  }
  .table .set {
    min-height: 64px;
    padding: 0.4rem min(0.6rem, 10px);
    border-top: 1px solid var(--line);
  }
  .table .set {
    transition: background-color 280ms var(--ease);
  }
  .table :global(.sortable) {
    gap: 0;
  }
  /* Swipe actions stay inside their row: a taller row (with the rest line) must not let them peek out. */
  .table :global(.sortable > li) {
    overflow: hidden;
  }
  /* colorize: done rows go quiet and neutral; the colour moves into a single, crisp check. */
  .table .set.done {
    background: var(--surface);
  }
  .table .set.done input {
    color: color-mix(in oklab, var(--text) 55%, var(--surface));
  }
  .table .set.done input {
    transition: color 280ms var(--ease);
  }
  .table .set.active {
    background: color-mix(in oklab, var(--accent) 10%, var(--surface));
  }
  .table .set input {
    background: transparent;
  }
  .table .set.active input {
    background: var(--bg);
  }
  .table .set :global(.mark) {
    background: transparent;
  }
  .table .set.active :global(.mark) {
    background: var(--accent);
  }
  .table .set.done :global(.mark) {
    background: var(--done);
  }
  .table .set {
    grid-template-columns: 44px 1fr 1fr 44px;
  }
  .table.unweighted .set,
  .table.unweighted .heads {
    grid-template-columns: 44px 1fr 44px;
  }
  .chk {
    position: relative;
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    min-height: 32px;
    margin: 0 auto;
    padding: 0;
    border-radius: 50%;
    background: none;
    box-shadow: inset 0 0 0 2px var(--line-strong);
    color: var(--text);
    transition: background-color 180ms var(--ease), box-shadow 180ms var(--ease);
  }
  /* The circle is 32px; the finger gets 48. */
  .chk::after {
    content: '';
    position: absolute;
    inset: -8px;
  }
  .set.active .chk {
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  /* One hue family: in hand = full accent, done = the same accent softened, pending = neutral. */
  .chk.on {
    background: rgb(var(--accent-rgb) / 0.22);
    box-shadow: none;
    color: var(--accent-hi);
  }
  @media (prefers-reduced-motion: no-preference) {
    .chk.on {
      animation: chk-pop 380ms var(--ease);
    }
  }
  @keyframes chk-pop {
    0% {
      transform: scale(0.7);
    }
    55% {
      transform: scale(1.15);
    }
  }
  .table .set :global(.mark),
  .table .set.active :global(.mark),
  .table .set.done :global(.mark) {
    background: transparent;
    box-shadow: none;
  }
  .table .set.active :global(.mark) {
    color: var(--accent-hi);
  }
  .table .set.done :global(.mark) {
    color: color-mix(in oklab, var(--accent-hi) 60%, var(--muted));
  }
  /* Design: values sit bare in every row (the active one too); a box appears only while you edit. */
  .table .set input,
  .table .set.active input {
    background: transparent;
    border-color: transparent;
    box-shadow: none;
    font-size: min(1.5rem, 26cqi);
  }
  .table .set input:focus {
    background: var(--bg);
    border-color: var(--accent);
  }
  .table .set.done input {
    color: var(--muted);
  }
  /* Set numbers and kinds keep their colour: muted pending, accent in hand, burnt done, and each kind its own. */
  .table .set :global(.mark) {
    color: var(--muted);
    font-size: var(--t-md);
  }
  .table .set :global(.mark.st-warmup) {
    color: var(--ember);
  }
  .table .set :global(.mark.st-drop) {
    color: var(--info);
  }
  .table .set :global(.mark.st-failure) {
    color: var(--danger);
  }
  .inrest {
    padding: 0 0.9rem 0.5rem;
  }
  .table {
    display: grid;
    gap: 0.5rem;
  }
  .heads,
  .set {
    display: grid;
    grid-template-columns: 48px 1fr 1fr;
    gap: min(0.5rem, 8px);
    align-items: center;
  }
  .set.drop {
    grid-template-columns: 48px 1fr 1fr 48px;
  }
  .set :global(.mark) {
    width: 100%;
    display: grid;
    place-items: center;
    min-height: 50px;
    padding: 0;
    border-radius: var(--radius-md);
    background: var(--surface);
    box-shadow: none;
    color: var(--muted);
    font-weight: 600;
    font-size: var(--t-md);
    transition: background 0.2s var(--ease), color 0.2s var(--ease), transform 140ms var(--ease);
  }
  .set :global(.mark:active) {
    transform: scale(0.94);
  }
  /* DR-0037 roles: orange is the set in hand, burnt tones are sets already done. */
  .set.active :global(.mark) {
    background: var(--accent);
    color: var(--accent-ink);
  }
  /* Life: a set ticked off pops once with a ring of light. */
  @media (prefers-reduced-motion: no-preference) {
    .set.done :global(.mark) {
      animation: set-pop 520ms var(--ease);
    }
  }
  @keyframes set-pop {
    0% {
      transform: scale(0.86);
      box-shadow: 0 0 0 0 rgb(var(--accent-rgb) / 0.55);
    }
    45% {
      transform: scale(1.08);
    }
    100% {
      transform: scale(1);
      box-shadow: 0 0 0 14px rgb(var(--accent-rgb) / 0);
    }
  }
  .set.done :global(.mark) {
    background: var(--done);
    box-shadow: inset 0 0 0 1.5px var(--done-edge);
    color: var(--done-ink);
  }
  .heads {
    color: var(--faint);
    /* Three captions side by side: large text stops before they touch. */
    font-size: min(var(--t-xs), 4vw);
    font-weight: 500;
    text-align: center;
  }
  .set input {
    min-width: 0;
    min-height: 50px;
    padding: 0 min(0.5rem, 4px);
    border-radius: var(--radius-md);
    border: 2px solid transparent;
    box-shadow: none;
    text-align: center;
    font-family: var(--font-display);
    font-weight: 600;
    font-size: 1.5rem;
    font-variant-numeric: tabular-nums;
    transition: border-color 200ms var(--ease), background-color 200ms var(--ease), color 200ms var(--ease);
  }
  .set input:focus {
    border-color: var(--accent);
    box-shadow: none;
  }
  .set.active input {
    background: var(--bg);
    border-color: var(--line-strong);
  }
  .set.active input:focus {
    border-color: var(--accent);
  }
  .set.done input {
    color: var(--muted);
  }
  .check {
    display: grid;
    place-items: center;
    width: 48px;
    min-height: 48px;
    height: 48px;
    padding: 0;
    background: var(--surface);
    box-shadow: 0 0 0 1px var(--line) inset;
    color: var(--faint);
  }
  .set.done .check {
    background: var(--done);
    box-shadow: inset 0 0 0 1.5px var(--done-edge);
    color: var(--done-ink);
  }
  .set.drop {
    container-type: inline-size;
    margin-top: -0.25rem;
  }
  .set.drop input {
    min-height: 40px;
    font-size: min(var(--t-md), 7cqi);
  }
  .set.drop .check {
    justify-self: center;
    width: 40px;
    min-height: 40px;
    height: 40px;
  }
  .drop-mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.15rem;
    min-height: 40px;
    padding: 0;
    background: none;
    box-shadow: none;
    color: var(--faint);
    font-size: var(--t-md);
  }
  .adddrop {
    justify-self: start;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    min-height: 36px;
    margin-left: calc(48px + 0.5rem);
    padding: 0 0.75rem;
    background: none;
    box-shadow: 0 0 0 1px var(--line) inset;
    color: var(--muted);
    font-size: var(--t-xs);
    font-weight: 500;
  }
  /* Column captions line up with the row cells. */
  .table .heads {
    grid-template-columns: 44px 1fr 1fr 44px;
    padding: 0 min(0.6rem, 10px);
  }
  /* Plan: the trailing remove sits where the check sits in the log. */
  .del {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    min-height: 40px;
    margin: 0 auto;
    padding: 0;
    background: none;
    box-shadow: none;
    color: var(--muted);
  }
</style>
