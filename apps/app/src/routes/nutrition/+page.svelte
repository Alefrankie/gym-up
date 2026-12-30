<script lang="ts">
  import { guardUnsaved } from '#lib/unsaved';
  import LoadError from '#lib/components/LoadError.svelte';
  import SectionHeader from '#lib/components/SectionHeader.svelte';
  import BackLink from '#lib/components/BackLink.svelte';
  import Segmented from '#lib/components/Segmented.svelte';
  import Skeleton from '#lib/components/Skeleton.svelte';
  import { t, dateLocale } from '#lib/i18n';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { onMount, untrack } from 'svelte';
  import {
    analyzeMealResponseSchema,
    calorieGoalSchema,
    dailySummarySchema,
    MEAL_LIMITS,
    nutritionHistoryResponseSchema,
    type DailySummaryDto,
    type LogMealRequest,
    type MealAnalysisDto,
    type NutritionEntryDto,
    type UpdateMealRequest,
  } from '@gym-up/contracts';
  import { api, ApiRequestError, NetworkError } from '#lib/api/client';
  import { cachedGet, updateCached } from '#lib/offline/cache';
  import { sync } from '#lib/offline/sync.svelte';
  import { blobToBase64, compressImage } from '#lib/image';
  import { withoutThousands } from '#lib/number-format';
  import { dayTitle as titleOf, localDay } from '#lib/dates';
  import { facts } from '#lib/facts';
  import Facts from '#lib/components/Facts.svelte';
  import { eatenAt, fieldTime, mealDays, oldestMeal, withChanges } from '#lib/meal-days';
  import { asEntry, editMeal, ENTRIES, saveMeal } from '#lib/meal-log';
  import { mealName, usualMeals, type UsualMeal } from '#lib/usual-meals';
  import { session } from '#lib/session';
  import AppNav from '#lib/components/AppNav.svelte';
  import FirstStep from '#lib/components/FirstStep.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import MealPhoto from '#lib/components/MealPhoto.svelte';
  import Overlay from '#lib/components/Overlay.svelte';
  import OverflowMenu from '#lib/components/OverflowMenu.svelte';
  import RecipeBrowser from '#lib/components/RecipeBrowser.svelte';
  import Sheet from '#lib/components/Sheet.svelte';

  interface Draft {
    id: string;
    foodItems: MealAnalysisDto['foodItems'];
    /** What it was, for a meal written by hand; undefined when a photo already named its foods. */
    name?: string;
    userEdited: boolean;
    /** Date and time it was eaten, once the person says it was not now. */
    when?: string;
    image?: Blob;
    /** The saved meal being corrected, as it was, and what the form said on opening. */
    editing?: { entry: NutritionEntryDto; opened: string };
  }

  let summary = $state<DailySummaryDto | null>(null);
  /** The goal set on this phone, which the server may not have yet. */
  let goalSet = $state<{ goal: number | null } | null>(null);
  let listed = $state.raw<NutritionEntryDto[]>([]);
  /** Saved or deleted on this phone; kept while the screen is open, since a read may have left before they arrived. */
  let added = $state.raw<NutritionEntryDto[]>([]);
  let deleted = $state.raw<ReadonlySet<string>>(new Set());
  let edited = $state.raw<ReadonlyMap<string, UpdateMealRequest>>(new Map());
  const entries = $derived(withChanges(listed, added, deleted, edited));
  /** Until the meals arrive, their sum and "none yet" are not known. */
  let entriesReady = $state(false);
  /** Something on the screen is missing because it could not be loaded. */
  const incomplete = $derived(!summary || !entriesReady);
  let draft = $state<Draft | null>(null);
  /** The draft's numbers as typed: a number field would read "1.200" as 1.2. */
  let figures = $state({ calories: '', protein: '', carbs: '', fat: '' });
  let goalInput = $state('');
  let error = $state<string | null>(null);
  let notice = $state<string | null>(null);
  let busy = $state(false);

  // The tab lives in the URL so coming back from a recipe lands on Recetas, not on the log.
  let tab = $state<'today' | 'recipes'>('today');

  function selectTab(next: 'today' | 'recipes') {
    tab = next;
    void goto(next === 'recipes' ? '/nutrition?tab=recetas' : '/nutrition', { replaceState: true });
  }

  // A photo already analysed, or a meal with something written in it.
  guardUnsaved(() => !!draft && (draft.editing ? written() !== draft.editing.opened : draft.name === undefined || !!draft.name.trim() || !!figures.calories.trim()));
  const written = () => JSON.stringify([draft?.name, draft?.when, figures]);

  function describe(e: unknown, fallback: string): string {
    if (e instanceof NetworkError) return t('nutrition.needsConnection');
    if (e instanceof ApiRequestError) {
      return e.message;
    }
    return fallback;
  }

  async function load() {
    const showEntries = (list: NutritionEntryDto[]) => ((listed = list), (entriesReady = true));
    try {
      // Each part shows as soon as it arrives.
      await Promise.all([
        cachedGet('/nutrition/summary', dailySummarySchema, { onCached: (c) => (summary = c.data) }).then((r) => (summary = r.data)),
        cachedGet(ENTRIES, nutritionHistoryResponseSchema, { onCached: (c) => showEntries(c.data) }).then((r) => showEntries(r.data)),
      ]);
    } catch (e) {
      error = describe(e, t('nutrition.loadError'));
    }
  }

  onMount(async () => {
    if (page.url.searchParams.get('tab') === 'recetas') tab = 'recipes';
    if (!(await session.require())) return;
    for (const { command } of await sync.outbox.items()) {
      if (command.type === 'log-meal') added = [asEntry(command.meal), ...added];
      if (command.type === 'edit-meal') correct(command.mealId, command.changes);
      if (command.type === 'calorie-goal') goalSet = { goal: command.goal };
      if (command.type === 'delete-meal') deleted = new Set([...deleted, command.mealId]);
    }
    await load();
  });

  // Once everything has been sent, the server's copy brings the photo of a meal saved here.
  let waited = false;
  $effect(() => {
    if (sync.pending > 0) waited = true;
    else if (waited) {
      waited = false;
      void untrack(load);
    }
  });

  async function analyze(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || busy) return;
    busy = true;
    error = null;
    notice = null;
    try {
      const image = await compressImage(file, 1280, 0.75);
      const result = await api('/nutrition/analyze', {
        body: { imageBase64: await blobToBase64(image), mimeType: 'image/jpeg' },
        schema: analyzeMealResponseSchema,
        timeoutMs: 45_000,
      });
      const shown = (n: number) => String(Math.round(n));
      figures = { calories: shown(result.totalCalories), protein: shown(result.totalProtein), carbs: shown(result.totalCarbs), fat: shown(result.totalFat) };
      draft = { foodItems: result.foodItems, id: crypto.randomUUID(), userEdited: false, image };
    } catch (e) {
      const status = e instanceof ApiRequestError ? e.status : 0;
      if (status === 503) error = t('nutrition.aiDisabled');
      else if (status === 422) error = t('nutrition.noFood');
      else error = describe(e, t('nutrition.analyzeError'));
    } finally {
      busy = false;
    }
  }

  function manual() {
    error = null;
    draft = { id: crypto.randomUUID(), name: '', foodItems: [], userEdited: true };
    figures = { calories: '', protein: '', carbs: '', fat: '' };
  }

  const correct = (id: string, changes: UpdateMealRequest) => (edited = new Map(edited).set(id, { ...edited.get(id), ...changes }));

  function edit(e: NutritionEntryDto) {
    error = notice = null;
    const shown = (n: number) => (Math.round(n) ? String(Math.round(n)) : '');
    figures = { calories: String(Math.round(e.totalCalories)), protein: shown(e.totalProtein), carbs: shown(e.totalCarbs), fat: shown(e.totalFat) };
    draft = {
      id: e.id,
      // One food carries the meal's name; several are listed as they are.
      ...(e.foodItems.length > 1 ? { foodItems: e.foodItems } : { foodItems: [], name: mealName(e) }),
      userEdited: true,
      when: fieldTime(new Date(e.loggedAt)),
    };
    draft.editing = { entry: e, opened: written() };
  }

  const usual = $derived(usualMeals(entries, t('nutrition.meal')));

  /** Fills the form with a meal eaten before; it can still be changed before saving. */
  function repeat(m: UsualMeal) {
    if (!draft) return;
    draft.name = m.name;
    figures = { calories: String(m.calories), protein: String(m.protein), carbs: String(m.carbs), fat: String(m.fat) };
  }

  const touched = (event: Event) => {
    (event.currentTarget as HTMLInputElement).setCustomValidity('');
    if (draft) draft.userEdited = true;
  };

  /** The figures as numbers, or null after pointing at the first one that is not a possible amount. */
  function readFigures(form: HTMLFormElement) {
    const read = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    for (const key of ['calories', 'protein', 'carbs', 'fat'] as const) {
      const text = key === 'calories' ? withoutThousands(figures[key]) : figures[key].trim();
      const box = form.elements.namedItem(key) as HTMLInputElement;
      box.setCustomValidity('');
      const max = key === 'calories' ? MEAL_LIMITS.calories : MEAL_LIMITS.grams;
      // Only the calories are needed; an empty macro is none.
      const value = text ? Number(text.replace(',', '.')) : key === 'calories' ? NaN : 0;
      if (!(value >= 0 && value <= max)) {
        box.setCustomValidity(t('nutrition.figureInvalid', { max }));
        box.reportValidity();
        return null;
      }
      read[key] = value;
    }
    return read;
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (!draft || busy) return;
    const form = event.currentTarget as HTMLFormElement;
    if (draft.editing && written() === draft.editing.opened) {
      draft = null;
      return;
    }
    const read = readFigures(form);
    if (!read) return;
    // An older meal keeps its moment, even one too old to choose now.
    const sameMoment = !!draft.editing && draft.when === fieldTime(new Date(draft.editing.entry.loggedAt));
    const eaten = sameMoment ? new Date(draft.editing!.entry.loggedAt) : draft.editing && !draft.when ? null : eatenAt(draft.when ?? '');
    if (!eaten) {
      const box = form.elements.namedItem('when') as HTMLInputElement;
      box.setCustomValidity(t('nutrition.whenInvalid'));
      box.reportValidity();
      return;
    }
    busy = true;
    error = null;
    try {
      const { image, name, when: _, editing, ...rest } = draft;
      // Plain copies: the phone's database refuses reactive ones.
      const foodItems = $state.snapshot(rest.foodItems);
      const meal = { ...rest, totalCalories: read.calories, totalProtein: read.protein, totalCarbs: read.carbs, totalFat: read.fat };
      const foods = foodItems.length ? foodItems : [{ name: name?.trim() || t('nutrition.meal'), ...read }];
      if (editing) {
        const { id, userEdited: __, ...totals } = meal;
        const changes: UpdateMealRequest = { ...totals, foodItems: foods, ...(sameMoment ? {} : { loggedAt: eaten.toISOString() }) };
        await editMeal(id, changes);
        correct(id, changes);
        draft = null;
        notice = t('nutrition.corrected');
        return;
      }
      const body: LogMealRequest = {
        ...meal,
        loggedAt: eaten.toISOString(),
        foodItems: foods,
        ...(image ? { imageBase64: await blobToBase64(image), mimeType: 'image/jpeg' as const } : {}),
      };
      added = [await saveMeal(body), ...added];
      draft = null;
      notice = t('nutrition.saved');
    } catch (e) {
      error = describe(e, t('nutrition.saveError'));
    } finally {
      busy = false;
    }
  }

  async function removeEntry(e: NutritionEntryDto) {
    error = null;
    try {
      await sync.enqueue({ type: 'delete-meal', mealId: e.id });
      deleted = new Set([...deleted, e.id]);
      await updateCached<NutritionEntryDto[]>(ENTRIES, (list) => list.filter((x) => x.id !== e.id));
    } catch (err) {
      error = describe(err, t('nutrition.deleteError'));
    }
  }

  let savingGoal = $state(false);

  async function saveGoal(event: SubmitEvent) {
    event.preventDefault();
    if (savingGoal) return;
    error = null;
    const value = goalInput.trim() === '' ? null : Number(withoutThousands(goalInput));
    const parsed = calorieGoalSchema.safeParse({ dailyCalorieGoal: value });
    if (!parsed.success) {
      error = t('nutrition.goalInvalid');
      return;
    }
    savingGoal = true;
    try {
      const goal = parsed.data.dailyCalorieGoal;
      await sync.enqueue({ type: 'calorie-goal', goal });
      goalSet = { goal };
      editingGoal = false;
      await updateCached<DailySummaryDto>('/nutrition/summary', (s) => ({ ...s, goal, remaining: goal === null ? null : goal - s.consumed }));
    } catch (e) {
      error = describe(e, t('nutrition.goalSaveError'));
    } finally {
      savingGoal = false;
    }
  }

  const todayMacros = $derived.by(() => {
    const day = new Date().toDateString();
    const m = { p: 0, c: 0, g: 0 };
    for (const e of entries) {
      if (new Date(e.loggedAt).toDateString() !== day) continue;
      m.p += e.totalProtein;
      m.c += e.totalCarbs;
      m.g += e.totalFat;
    }
    return m;
  });
  const time = (iso: string) => new Date(iso).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
  const days = $derived(mealDays(entries));
  const today = localDay();
  const dayTitle = (day: string) => titleOf(day, today);
  let photo = $state<{ url: string; name: string } | null>(null);
  /**
   * Eaten today. Summed here so a meal still waiting to be sent counts; the server's sum is only for the moment
   * before the meals arrive, or a day with more of them than the list holds.
   */
  const consumed = $derived.by(() => {
    if (!entriesReady) return summary?.consumed ?? 0;
    const first = days[0]?.day === today ? days[0].calories : 0;
    return first ?? summary?.consumed ?? 0;
  });
  let editingGoal = $state(false);
</script>

{#snippet mealForm()}
  {#if draft}
    <form class="meal" class:card={!draft.editing} novalidate onsubmit={save}>
      {#if !draft.editing}<SectionHeader title={t(draft.name === undefined ? 'nutrition.review' : 'nutrition.addMeal')} />{/if}
      {#if draft.name !== undefined}
        {#if usual.length && !draft.editing}
          <div class="usual">
            <p id="usual-meals">{t('nutrition.repeat')}</p>
            <div class="chips" role="group" aria-labelledby="usual-meals">
              {#each usual as m (m.name)}
                {@const on = draft.name === m.name && figures.calories === String(m.calories)}
                <button type="button" class="chip" class:on aria-pressed={on} onclick={() => repeat(m)}><span class="name">{m.name}</span> {m.calories} kcal</button>
              {/each}
            </div>
          </div>
        {/if}
        <label>{t('nutrition.what')}<input maxlength="120" placeholder={t('nutrition.whatPlaceholder')} bind:value={draft.name} /></label>
      {/if}
      {#each draft.foodItems as item}
        <p class="muted">{item.name} · {Math.round(item.calories)} kcal</p>
      {/each}
      <div class="fields">
        <label>{t('nutrition.calories')}<input required name="calories" inputmode="decimal" autocomplete="off" placeholder="0" bind:value={figures.calories} oninput={touched} /></label>
        <label>{t('nutrition.protein')}<input name="protein" inputmode="decimal" autocomplete="off" placeholder="0" bind:value={figures.protein} oninput={touched} /></label>
        <label>{t('nutrition.carbs')}<input name="carbs" inputmode="decimal" autocomplete="off" placeholder="0" bind:value={figures.carbs} oninput={touched} /></label>
        <label>{t('nutrition.fat')}<input name="fat" inputmode="decimal" autocomplete="off" placeholder="0" bind:value={figures.fat} oninput={touched} /></label>
      </div>
      {#if draft.when === undefined}
        <button type="button" class="text-toggle ghost" onclick={() => draft && (draft.when = fieldTime(new Date()))}>{t('nutrition.earlier')}</button>
      {:else}
        <label>{t('nutrition.when')}<input type="datetime-local" name="when" min={fieldTime(oldestMeal())} max={fieldTime(new Date())} bind:value={draft.when} oninput={(e) => e.currentTarget.setCustomValidity('')} {@attach (el: HTMLInputElement) => el.focus()} /></label>
      {/if}
      {#if draft.editing && error}<p class="error" role="alert">{error}</p>{/if}
      <div class="row">
        <button type="button" disabled={busy} onclick={() => (draft = null)}>{t('common.cancel')}</button>
        <button type="submit" class="primary" disabled={busy} aria-busy={busy} aria-label={busy ? t('common.saving') : undefined}><span class="busy-label">{t('common.save')}</span>{#if busy}<span class="busy-spin" aria-hidden="true"></span>{/if}</button>
      </div>
    </form>
  {/if}
{/snippet}

<main>
  <BackLink href="/more" label={t('nav.more')} />
  <h1>{t('nutrition.title')}</h1>

  <Segmented
    role="tablist"
    style="margin-bottom: 0.9rem"
    ariaLabel={t('nutrition.title')}
    value={tab}
    onchange={selectTab}
    options={[
      { value: 'today', label: t('recipes.tab.today') },
      { value: 'recipes', label: t('recipes.tab.recipes') },
    ]}
  />

  {#if tab === 'today'}
    {#if error}<LoadError message={error} retry={incomplete} />{/if}
    {#if notice}<p class="ok" role="status">{notice}</p>{/if}

  <!-- Logging the meal comes first; the day's totals and the goal follow. -->
  {#if draft && !draft.editing}
    {@render mealForm()}
  {:else}
    <div class="row">
      <label class="cta" class:disabled={busy}>
        <Icon name="camera" size={18} />
        {busy ? t('nutrition.analyzing') : t('nutrition.photo')}
        <input type="file" accept="image/*" capture="environment" onchange={analyze} disabled={busy} class="sr-only" />
      </label>
      <button type="button" disabled={busy} onclick={manual}><Icon name="plus" size={16} /> {t('nutrition.manual')}</button>
    </div>
  {/if}

  {#if summary}
    {@const goal = goalSet ? goalSet.goal : summary.goal}
    {@const over = goal !== null && consumed > goal}
    <section class="card hero">
      <p class="total">
        <span class="big-number kcal" class:over>{Math.round(consumed)}</span>
        <span class="muted">{goal ? `/ ${goal} kcal` : 'kcal'}</span>
      </p>
      {#if goal}
        <div class="track" role="progressbar" aria-valuemin="0" aria-valuemax={goal} aria-valuenow={Math.min(consumed, goal)}>
          <div class="fill" class:over style="width: {Math.min(100, (consumed / goal) * 100)}%"></div>
        </div>
        <p class="muted left">{over ? t('nutrition.over', { n: Math.round(consumed - goal) }) : t('nutrition.remaining', { n: Math.round(goal - consumed) })}</p>
      {:else}
        <p class="muted left">{t('nutrition.noGoal')}</p>
      {/if}
      <div class="macros">
        <div><span class="big-number">{entriesReady ? Math.round(todayMacros.p) : '–'}</span><span class="muted">{t('nutrition.proteinG')}</span></div>
        <div><span class="big-number">{entriesReady ? Math.round(todayMacros.c) : '–'}</span><span class="muted">{t('nutrition.carbsG')}</span></div>
        <div><span class="big-number">{entriesReady ? Math.round(todayMacros.g) : '–'}</span><span class="muted">{t('nutrition.fatG')}</span></div>
      </div>
      {#if editingGoal}
        <form class="goal" onsubmit={saveGoal}>
          <label>{t('nutrition.dailyGoal')}<!-- svelte-ignore a11y_autofocus --><input inputmode="numeric" bind:value={goalInput} placeholder={t('nutrition.noGoalPlaceholder')} autofocus /></label>
          <button type="submit" aria-disabled={savingGoal} aria-busy={savingGoal} aria-label={savingGoal ? t('common.saving') : undefined}><span class="busy-label">{t('common.save')}</span>{#if savingGoal}<span class="busy-spin" aria-hidden="true"></span>{/if}</button>
        </form>
      {:else}
        <button type="button" class="text-toggle ghost" onclick={() => ((goalInput = goal ? String(goal) : ''), (editingGoal = true))}>{goal ? t('nutrition.editGoal') : t('nutrition.setGoal')}</button>
      {/if}
    </section>
  {:else if !error}
    <Skeleton variant="card" rows={1} height={220} label={t('nutrition.loadingDay')} />
  {/if}


  {#if entries.length === 0}
    <!-- Only once the day has loaded: before that, "none yet" may not be true. -->
    {#if summary && entriesReady}<FirstStep icon="utensils" title={t('nutrition.empty')} text={t('nutrition.emptyText')} />{/if}
  {:else}
    {#each days as d (d.day)}
      <!-- Today's sum is already in the card above. -->
      <SectionHeader title={dayTitle(d.day)} subtitle={d.day !== today && d.calories !== null ? `${d.calories} kcal` : undefined} />
      <ul class="list">
        {#each d.meals as e (e.id)}
          {@const name = mealName(e) || t('nutrition.meal')}
          <li>
            <div class="row-body">
              {#if e.hasPhoto}<MealPhoto id={e.id} {name} onopen={(url) => (photo = { url, name })} />{/if}
              <span class="grow">
                <strong class="name-line">{name}</strong>
                <span class="muted"><Facts of={[`${Math.round(e.totalCalories)} kcal`, time(e.loggedAt)]} /></span>
                {#if e.totalProtein || e.totalCarbs || e.totalFat}<span class="muted">{t('nutrition.macrosShort', { p: Math.round(e.totalProtein), c: Math.round(e.totalCarbs), f: Math.round(e.totalFat) })}</span>{/if}
              </span>
            </div>
            <OverflowMenu
              label={t('nutrition.optionsNamed', { name })}
              title={name}
              items={[
                { label: t('common.edit'), icon: 'edit', onselect: () => edit(e) },
                { label: t('common.delete'), icon: 'trash', danger: true, confirm: { title: t('nutrition.confirmDelete'), message: facts(name, `${Math.round(e.totalCalories)} kcal`), confirmLabel: t('common.delete') }, onselect: () => removeEntry(e) },
              ]}
            />
          </li>
        {/each}
      </ul>
    {/each}
  {/if}
  {:else}
    <RecipeBrowser />
  {/if}

  {#if draft?.editing}
    <Sheet title={t('nutrition.editMeal')} onclose={() => (draft = null)}>{@render mealForm()}</Sheet>
  {/if}

  {#if photo}
    <Overlay title={photo.name} onclose={() => (photo = null)}>
      <img class="plate" src={photo.url} alt={photo.name} />
    </Overlay>
  {/if}
</main>

<AppNav />

<style>
  .text-toggle {
    justify-self: start;
    min-height: 44px;
    padding: 0;
    background: none;
    box-shadow: none;
    color: var(--accent-hi);
    font-size: var(--t-sm);
  }
  .total {
    display: flex;
    align-items: baseline;
    gap: 0.4rem;
    margin: 0 0 0.6rem;
  }
  .total .muted {
    font-size: var(--t-sm);
  }
  .kcal {
    color: var(--text);
  }
  .kcal.over {
    color: var(--ember);
  }
  .track {
    height: 6px;
    border-radius: 999px;
    background: var(--raised);
    overflow: hidden;
  }
  .fill {
    height: 100%;
    border-radius: 999px;
    background: var(--accent);
    transition: width 300ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .fill.over {
    background: var(--ember);
  }
  .left {
    margin: 0.5rem 0 0;
    font-size: var(--t-sm);
  }
  .macros {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(4.5rem, 100%), 1fr));
    gap: 0.5rem;
    margin-top: 0.9rem;
    padding-top: 0.9rem;
    border-top: 1px solid var(--line);
  }
  .macros div {
    display: grid;
    gap: 0.1rem;
  }
  .macros .big-number {
    font-family: var(--font-body);
    font-size: var(--t-lg);
    font-weight: 600;
    line-height: 1.2;
  }
  .macros .muted {
    font-size: var(--t-xs);
  }
  .goal {
    display: flex;
    align-items: end;
    gap: 0.5rem;
    margin-top: 0.9rem;
  }
  .goal label {
    flex: 1;
  }
  .meal {
    gap: 0.75rem;
  }
  .meal > :global(*) {
    margin-block: 0;
  }
  .usual {
    min-width: 0;
  }
  .usual p {
    margin: 0 0 0.35rem;
    color: var(--muted);
    font-size: var(--t-sm);
  }
  /* One row that scrolls to the edges of the card, so the form below does not move down. */
  .chips {
    display: flex;
    gap: 0.4rem;
    margin: 0 -1rem;
    padding: 0 1rem;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .chips .chip {
    flex: none;
  }
  .chip .name {
    max-width: 11rem;
    overflow: hidden;
    color: var(--text);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .fields {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, max(7rem, 40%)), 1fr));
    gap: 0.6rem;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin: 0.75rem 0;
  }
  .row > * {
    flex: 1 1 7rem;
  }
  .row .primary {
    margin-top: 0;
  }
  button :global(svg) {
    vertical-align: -3px;
  }
  .cta {
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    min-height: var(--control);
    padding: 0.5rem 0.9rem;
    border-radius: var(--radius-sm);
    background: var(--accent);
    color: var(--accent-ink);
    font-size: var(--t-base);
    font-weight: 600;
    cursor: pointer;
  }
  .cta.disabled {
    opacity: 0.45;
    cursor: default;
  }
  .list li {
    align-items: center;
  }
  .list .grow span:first-child {
    display: block;
  }
  .name-line {
    overflow-wrap: anywhere;
  }
  .plate {
    display: block;
    max-width: 100%;
    max-height: 75vh;
    margin: 0 auto;
    border-radius: var(--radius-card);
  }
</style>
