import { t, type MessageKey } from '#lib/i18n';

/**
 * The starting programs store their days and focus in one language ("Monday", "Quads + Adductors", "Piernas + Glúteos").
 * These show them in the reader's language. Anything a person wrote that is not one of those words stays as it is.
 */
const DAYS: Record<string, MessageKey> = {};
const day = (key: MessageKey, ...names: string[]) => names.forEach((n) => (DAYS[n] = key));
day('programs.weekday.mon', 'monday', 'lunes', 'segunda', 'segunda-feira');
day('programs.weekday.tue', 'tuesday', 'martes', 'terca', 'terca-feira');
day('programs.weekday.wed', 'wednesday', 'miercoles', 'quarta', 'quarta-feira');
day('programs.weekday.thu', 'thursday', 'jueves', 'quinta', 'quinta-feira');
day('programs.weekday.fri', 'friday', 'viernes', 'sexta', 'sexta-feira');
day('programs.weekday.sat', 'saturday', 'sabado');
day('programs.weekday.sun', 'sunday', 'domingo');

const PARTS: Record<string, MessageKey> = {
  chest: 'labels.muscle.chest', pecho: 'labels.muscle.chest',
  shoulders: 'labels.muscle.shoulders', hombros: 'labels.muscle.shoulders',
  triceps: 'labels.muscle.triceps', biceps: 'labels.muscle.biceps',
  quads: 'labels.muscle.quadriceps', cuadriceps: 'labels.muscle.quadriceps',
  adductors: 'labels.muscle.adductors', aductores: 'labels.muscle.adductors',
  glutes: 'labels.muscle.glutes', gluteos: 'labels.muscle.glutes',
  hamstrings: 'labels.muscle.hamstrings', femorales: 'labels.muscle.hamstrings',
  back: 'labels.group.back', espalda: 'labels.group.back',
  legs: 'labels.group.legs', piernas: 'labels.group.legs',
  arms: 'labels.group.arms', brazos: 'labels.group.arms',
};

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();

/** The other day names the templates use, as they store them; some carry a letter ("Upper A"). */
const SPLITS: Record<string, MessageKey> = {
  'Full Body': 'programs.template.fullBody',
  'Lower Body': 'labels.group.legs',
  Upper: 'programs.split.upper',
  Lower: 'programs.split.lower',
  Push: 'programs.split.push',
  Pull: 'programs.split.pull',
  Legs: 'labels.group.legs',
  'Sesión libre': 'workout.freeSessionName',
};

/** A routine's name; a weekday, or a day of a template, reads in the current language. */
export function dayLabel(name: string): string {
  const weekday = DAYS[norm(name)];
  if (weekday) return t(weekday);
  // The name the app gives to an added day (programs.dayN).
  const added = /^(?:Día|Dia|Day) (\d+)$/.exec(name);
  if (added) return t('programs.dayN', { n: added[1]! });
  const [, split, letter] = /^(.+?)( [A-C])?$/.exec(name) ?? [];
  const key = split ? SPLITS[split] : undefined;
  return key ? t(key) + (letter ?? '') : name;
}

/** The day name to save after editing the one shown: untouched, the stored one stays, whatever the language. */
export function dayNameToSave(shown: string, stored: string): string {
  const name = shown.trim();
  return !name || name === dayLabel(stored) ? stored : name;
}

/** The templates the app ships with, by their stored name. */
const PROGRAMS: Record<string, { name: MessageKey; about: MessageKey }> = {
  'Lower Body (Gravl)': { name: 'programs.template.lower', about: 'programs.template.lowerAbout' },
  'Full Body 3-Day': { name: 'programs.template.fullBody', about: 'programs.template.fullBodyAbout' },
  'Push / Pull / Legs': { name: 'programs.template.ppl', about: 'programs.template.pplAbout' },
  'Upper / Lower 4-Day': { name: 'programs.template.upperLower', about: 'programs.template.upperLowerAbout' },
  'Female Glute Focus 5-Day': { name: 'programs.template.glutes', about: 'programs.template.glutesAbout' },
  'Male 5-Day Split': { name: 'programs.template.split', about: 'programs.template.splitAbout' },
};

/** A program's name; a template, or a copy that kept its name, reads in the current language. */
export function programLabel(name: string): string {
  const known = PROGRAMS[name];
  return known ? t(known.name) : name;
}

/** A program's description, which the templates store in Spanish only. */
export function programAbout(p: { name: string; description?: string | null; isTemplate: boolean }): string {
  const known = p.isTemplate ? PROGRAMS[p.name] : undefined;
  return known ? t(known.about) : (p.description ?? '');
}

/** The name to save after editing the one shown: untouched, the stored one stays, whatever the language. */
export function programNameToSave(shown: string, stored: string): string {
  const name = shown.trim();
  return !name || name === programLabel(stored) ? stored : name;
}

const WEEK: MessageKey[] = ['programs.weekday.sun', 'programs.weekday.mon', 'programs.weekday.tue', 'programs.weekday.wed', 'programs.weekday.thu', 'programs.weekday.fri', 'programs.weekday.sat'];

/** A routine called just "Monday" takes the name of its new day when moved to a single other one (0 = Sunday). */
export function renamedForDay(name: string, days: readonly number[]): string {
  return days.length === 1 && DAYS[norm(name)] ? t(WEEK[days[0]!]!) : name;
}

/** A routine's focus; translated only when every part is a known muscle group, so it never mixes languages. */
export function focusLabel(focus: string): string {
  const keys = focus.split('+').map((part) => PARTS[norm(part)]);
  return keys.every((k) => k !== undefined) ? keys.map((k) => t(k!)).join(' + ') : focus;
}
