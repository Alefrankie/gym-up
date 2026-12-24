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

/** A routine's name; one that is just a weekday reads in the current language. */
export function dayLabel(name: string): string {
  const key = DAYS[norm(name)];
  return key ? t(key) : name;
}

/** A routine's focus; translated only when every part is a known muscle group, so it never mixes languages. */
export function focusLabel(focus: string): string {
  const keys = focus.split('+').map((part) => PARTS[norm(part)]);
  return keys.every((k) => k !== undefined) ? keys.map((k) => t(k!)).join(' + ') : focus;
}
