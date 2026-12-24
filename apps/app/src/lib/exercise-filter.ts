import { EXERCISE_NAMES_ES, EXERCISE_NAMES_PT, type LibraryExerciseDto } from '@gym-up/contracts';

/** The muscle groups people actually think in; the full taxonomy still applies to each exercise. */
export const FILTER_MUSCLES = [
  'chest',
  'upper_back',
  'lats',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abdominals',
  'quadriceps',
  'hamstrings',
  'glutes',
  'adductors',
  'abductors',
  'calves',
  'lower_back',
  'cardio',
] as const;

export interface ExerciseFilter {
  q: string;
  /** Matches the primary or a secondary muscle; '' = any. */
  muscle: string;
  /** '' = any. */
  equipment: string;
  /** Style collection the exercise is tagged with ('calisthenics'); '' = any. Equipment is a separate filter. */
  style: string;
}

export const emptyFilter = (): ExerciseFilter => ({ q: '', muscle: '', equipment: '', style: '' });

/** Words people type for each muscle slug, in Spanish, Portuguese, and English, so "peito" or "pernas" find exercises. */
const MUSCLE_WORDS: Record<string, string> = {
  abdominals: 'abdominales abdominais abdomen abs core oblicuos obliquos abdominals',
  abductors: 'abductores abdutores abductors cadera anca',
  adductors: 'aductores adutores adductors entrepierna',
  biceps: 'biceps brazo brazos braco bracos arms',
  calves: 'gemelos gemeos pantorrillas panturrilhas chamorros calves',
  cardio: 'cardio aerobico resistencia',
  chest: 'pecho peito pectoral pectorales peitoral chest pecs',
  forearms: 'antebrazos antebrazo antebracos antebraco agarre pega forearms grip',
  full_body: 'cuerpo completo corpo inteiro full body',
  glutes: 'gluteos gluteo pompas cola rabiosque glutes',
  hamstrings: 'femorales isquiotibiales isquiotibiais isquios posteriores pierna piernas perna pernas hamstrings legs',
  lats: 'dorsales dorsais dorsal espalda costas back lats',
  lower_back: 'lumbares lumbar lombares lombar espalda baja costas baixas lower back',
  neck: 'cuello pescoco neck',
  quadriceps: 'cuadriceps quadriceps cuads quads pierna piernas perna pernas legs',
  shoulders: 'hombros hombro ombros ombro deltoides deltoide delts shoulders',
  traps: 'trapecio trapecios trapezio trapezios traps',
  triceps: 'triceps brazo brazos braco bracos arms',
  upper_back: 'espalda espalda alta costas costas altas romboides back',
};

const EQUIPMENT_WORDS: Record<string, string> = {
  barbell: 'barra barbell',
  dumbbell: 'mancuerna mancuernas halter halteres dumbbell',
  machine: 'maquina machine',
  cable: 'polea poleas polia polias cabo cabos cable',
  bodyweight: 'peso corporal sin peso sem peso sem carga bodyweight',
  pull_up_bar: 'barra dominadas barra fixa barra fija pull up bar colgarse',
  kettlebell: 'kettlebell pesa rusa',
  band: 'banda banda elastica liga elastico band',
};

/** Words that find a style collection; "calistenia" now reaches the tagged exercises, not every bodyweight one. */
const STYLE_WORDS: Record<string, string> = {
  calisthenics: 'calistenia calisthenics street workout',
};

/** Words that carry no meaning in a search ("press de banca con barra" → press, banca, barra). */
const STOP = new Set([
  'de', 'del', 'do', 'da', 'dos', 'das', 'con', 'com', 'en', 'em', 'no', 'na', 'nos', 'nas',
  'la', 'el', 'los', 'las', 'o', 'a', 'os', 'as', 'al', 'ao', 'aos', 'y', 'e', 'ou', 'para',
  'the', 'with', 'on', 'and',
]);

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();

/** Normalized words, with simple plurals folded ("flexiones" ~ "flexion", "curls" ~ "curl"). */
const words = (s: string) =>
  norm(s)
    .split(' ')
    .filter((w) => w && !STOP.has(w))
    .map(stem);

function stem(w: string): string {
  if (w.length > 4 && w.endsWith('es')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s')) return w.slice(0, -1);
  return w;
}

/** Edit distance with an early exit once it passes `max`. */
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      if (v < best) best = v;
    }
    if (best > max) return false;
    prev = cur;
  }
  return prev[b.length]! <= max;
}

/** How well one query word matches one indexed word: 0 = not at all. */
function wordScore(q: string, w: string): number {
  if (q === w) return 4;
  if (w.startsWith(q)) return q.length >= 2 ? 3 : 0;
  if (q.length >= 4 && w.includes(q)) return 2;
  const typos = q.length >= 8 ? 2 : q.length >= 4 ? 1 : 0;
  if (typos && within(q, w, typos)) return 1.5;
  return 0;
}

interface Indexed {
  /** Display and alias words: a match here counts in full. */
  names: string[];
  /** Muscle and equipment words: a match here counts less. */
  tags: string[];
  /** Each whole name (English, Spanish, Portuguese, aliases), normalized. */
  full: string[];
}

const cache = new WeakMap<LibraryExerciseDto, Indexed>();

function indexed(e: LibraryExerciseDto): Indexed {
  let ix = cache.get(e);
  if (!ix) {
    const es = EXERCISE_NAMES_ES[e.name] ?? [];
    const pt = EXERCISE_NAMES_PT[e.name] ?? [];
    const all = [e.name, ...es, ...pt];
    ix = {
      names: words(all.join(' ')),
      tags: words(
        [
          MUSCLE_WORDS[e.primaryMuscle] ?? e.primaryMuscle,
          ...e.secondaryMuscles.map((m) => m.replace('_', ' ')),
          EQUIPMENT_WORDS[e.equipment] ?? '',
          ...(e.styles ?? []).map((s) => STYLE_WORDS[s] ?? s),
        ].join(' '),
      ),
      full: all.map(norm),
    };
    cache.set(e, ix);
  }
  return ix;
}

/** 0 = no match. Every query word must match a name, alias, muscle or equipment word. */
export function searchScore(e: LibraryExerciseDto, query: string): number {
  const qs = words(query);
  if (!qs.length) return 1;
  const ix = indexed(e);
  let total = 0;
  for (const q of qs) {
    let best = 0;
    for (const w of ix.names) best = Math.max(best, wordScore(q, w));
    for (const w of ix.tags) best = Math.max(best, wordScore(q, w) * 0.6);
    if (!best) return 0;
    total += best;
  }
  // The whole query as typed: an exact name beats a name that starts with it, which beats one that contains it.
  const phrase = norm(query);
  if (ix.full.includes(phrase)) total += 6;
  else if (ix.full.some((n) => n.startsWith(phrase))) total += 4;
  else if (ix.full.some((n) => n.includes(phrase))) total += 3;
  // Among equals, the shorter (more basic) exercise first: "Squat" before "Bulgarian Squat".
  return total - ix.full[0]!.length * 0.01;
}

/** Words a spoken command wraps around the exercise name ("ahora toca el ejercicio de sentadilla", "agora fazer supino"). */
const SPOKEN_FILLER = new Set([
  'ejercicio', 'ejercicios', 'exercicio', 'exercicios', 'ahora', 'agora', 'toca', 'hacer', 'fazer', 'hago', 'faco',
  'vamos', 'voy', 'vou', 'por', 'favor', 'un', 'una', 'um', 'uma', 'lo', 'le', 'que',
]);

/**
 * Folds Spanish/Portuguese spelling and the way speakers say English names, so speech-to-text slips still meet:
 * "banca/vanca", "jalón/halón", "sentadilla/sentadiya", "squat/escuat", "press/pres", "hip thrust/jip trust".
 */
function sound(w: string): string {
  return w
    .replace(/^es(?=[^aeiou])/, 's')
    .replace(/qu/g, 'k')
    .replace(/c(?=[aou]|$)/g, 'k')
    .replace(/c(?=[ei])/g, 's')
    .replace(/z/g, 's')
    .replace(/v/g, 'b')
    .replace(/w/g, 'u')
    .replace(/ll/g, 'y')
    .replace(/th/g, 't')
    .replace(/[hj]/g, '')
    .replace(/(.)\1+/g, '$1');
}

const spokenCache = new Map<string, string[][]>();

/** Each name of an exercise (English, Spanish, Portuguese, aliases) as folded words. */
function spokenNames(name: string): string[][] {
  let names = spokenCache.get(name);
  if (!names) {
    names = [name, ...(EXERCISE_NAMES_ES[name] ?? []), ...(EXERCISE_NAMES_PT[name] ?? [])]
      .map((n) => words(n).map(sound))
      .filter((n) => n.length);
    spokenCache.set(name, names);
  }
  return names;
}

/**
 * How well a spoken phrase names this exercise; 0 = it does not. More forgiving than the search box: speech adds
 * filler words and mishears letters, so half the spoken words and half the words of one name must meet.
 */
export function spokenNameScore(name: string, spoken: string): number {
  const qs = words(spoken)
    .filter((w) => !SPOKEN_FILLER.has(w))
    .map(sound);
  if (!qs.length) return 0;
  let best = 0;
  for (const ws of spokenNames(name)) {
    let total = 0;
    let heard = 0;
    const covered = new Set<number>();
    for (const q of qs) {
      let top = 0;
      let at = -1;
      ws.forEach((w, i) => {
        const s = wordScore(q, w);
        if (s > top) [top, at] = [s, i];
      });
      if (top) {
        total += top;
        heard++;
        covered.add(at);
      }
    }
    const said = heard / qs.length;
    const coverage = covered.size / ws.length;
    if (said < 0.5 || coverage < 0.5) continue;
    best = Math.max(best, total * said * (0.5 + 0.5 * coverage));
  }
  return best;
}

/**
 * The catalog is a few hundred items, so search runs on the phone: instant, and it works offline. Matches are
 * accent and typo tolerant, understand Spanish, Portuguese, and English names and aliases, and come best first;
 * with no query they come in alphabetical order of `name(e)`, the name shown on screen.
 */
export function filterExercises(
  items: readonly LibraryExerciseDto[],
  f: ExerciseFilter,
  name: (e: LibraryExerciseDto) => string = (e) => e.name,
): LibraryExerciseDto[] {
  const scored: { e: LibraryExerciseDto; score: number; label: string }[] = [];
  for (const e of items) {
    if (f.muscle && e.primaryMuscle !== f.muscle && !e.secondaryMuscles.includes(f.muscle)) continue;
    if (f.equipment && e.equipment !== f.equipment) continue;
    // A collection is independent of the equipment: only exercises actually tagged with it pass.
    if (f.style && !(e.styles ?? []).includes(f.style)) continue;
    const score = searchScore(e, f.q);
    if (score > 0) scored.push({ e, score, label: name(e) });
  }
  scored.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
  return scored.map((s) => s.e);
}

/** Whether any filter is set: with none, the picker leads with favourites and recents (DR-0041). */
/** Made by another member: anyone may read it, only its owner can star it or put it in a routine (DR-0017). */
export const isOthers = (e: Pick<LibraryExerciseDto, 'ownerId'>, userId: string | undefined): boolean =>
  e.ownerId !== null && e.ownerId !== userId;

export const hasFilter = (f: ExerciseFilter): boolean => !!(f.q.trim() || f.muscle || f.equipment || f.style);

/**
 * Exercises grouped by primary muscle, in the order of the muscle chips; muscles outside them (neck, full body,
 * other) come last. The order inside each group is kept, so a filtered list stays alphabetical.
 */
export function groupByMuscle<T extends { primaryMuscle: string }>(items: readonly T[]): { muscle: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const e of items) {
    const list = groups.get(e.primaryMuscle);
    if (list) list.push(e);
    else groups.set(e.primaryMuscle, [e]);
  }
  const order = (m: string) => {
    const i = (FILTER_MUSCLES as readonly string[]).indexOf(m);
    return i < 0 ? FILTER_MUSCLES.length : i;
  };
  return [...groups.entries()].sort(([a], [b]) => order(a) - order(b) || a.localeCompare(b)).map(([muscle, list]) => ({ muscle, items: list }));
}

/** Rows to draw first in a long exercise list (more than a tall phone shows), and how many to add each time. */
export const FIRST_ROWS = 16;
export const MORE_ROWS = 48;

/** The groups that hold the first `rows` rows; `drawn` is the part of each one to draw, `items` is still all of it. */
export function firstRows<G extends { items: readonly unknown[] }>(groups: readonly G[], rows: number): (G & { drawn: G['items'] })[] {
  const out: (G & { drawn: G['items'] })[] = [];
  for (const g of groups) {
    if (rows <= 0) break;
    out.push({ ...g, drawn: rows >= g.items.length ? g.items : g.items.slice(0, rows) });
    rows -= g.items.length;
  }
  return out;
}

/** The exercises last logged, most recent first (DR-0041). */
export function recentExercises<T extends { lastUsedAt?: string | null }>(items: readonly T[], limit = 10): T[] {
  return items
    .filter((e) => e.lastUsedAt)
    .sort((a, b) => Date.parse(b.lastUsedAt!) - Date.parse(a.lastUsedAt!))
    .slice(0, limit);
}
