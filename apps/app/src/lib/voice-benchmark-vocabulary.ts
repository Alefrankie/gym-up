/**
 * Closed vocabulary for the benchmark's restricted Vosk mode, and the phrases the benchmark asks for.
 *
 * Vosk takes a grammar as a JSON list of phrases and accepts any sequence of them. One phrase holding
 * every word therefore restricts the words without fixing their order, and `[unk]` absorbs the rest
 * (music, other people, words outside the gym domain).
 */

/** Spanish words a hands-free workout command can contain, grouped by what they are for. */
export const COMMAND_WORDS = {
  numbers: [
    'cero', 'un', 'uno', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez',
    'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve',
    'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis',
    'veintisiete', 'veintiocho', 'veintinueve', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta',
    'ochenta', 'noventa', 'cien', 'ciento', 'doscientos', 'y', 'medio', 'media', 'coma', 'punto',
  ],
  units: ['kilo', 'kilos', 'libra', 'libras', 'repetición', 'repeticiones', 'veces'],
  done: ['ya', 'terminé', 'terminado', 'terminada', 'acabé', 'listo', 'lista', 'hecho', 'hecha', 'hice'],
  weight: ['aumenta', 'sube', 'súbele', 'baja', 'bájale', 'quita', 'quítale', 'pon', 'ponle', 'peso', 'más', 'menos'],
  sets: ['agrega', 'añade', 'otra', 'serie', 'series', 'calentamiento', 'fallo', 'normal'],
  navigation: ['siguiente', 'anterior', 'ejercicio', 'vamos', 'pasa', 'salta'],
  rest: ['descanso'],
  undo: ['deshacer', 'deshaz', 'corrige', 'cancela'],
  finish: ['terminar', 'entrenamiento'],
  glue: ['la', 'el', 'lo', 'de', 'al', 'con', 'en', 'es', 'esta', 'este', 'a', 'sí', 'no'],
} as const;

export const COMMAND_VOCABULARY: readonly string[] = [...new Set(Object.values(COMMAND_WORDS).flat())];

/** The grammar string for a Vosk recogniser limited to `words`, in any order. */
export function voskGrammar(words: readonly string[] = COMMAND_VOCABULARY): string {
  return JSON.stringify([words.join(' '), '[unk]']);
}

/** The words of a phrase as a recogniser would return them: lower case, no punctuation. */
export function spokenWords(phrase: string): string[] {
  return phrase.toLocaleLowerCase('es').replace(/[.,:;¿?¡!«»"]/g, ' ').split(/\s+/).filter(Boolean);
}

export type BenchmarkPrompt = {
  text: string;
  /** `command`: fits the closed vocabulary. `dictation`: free speech, which the restricted mode cannot follow. */
  kind: 'command' | 'dictation';
};

export const BENCHMARK_PROMPTS: readonly BenchmarkPrompt[] = [
  { kind: 'command', text: 'Ya terminé la serie.' },
  { kind: 'command', text: 'Terminé.' },
  { kind: 'command', text: 'Hice ocho con setenta y cinco kilos.' },
  { kind: 'command', text: 'Aumenta el peso.' },
  { kind: 'command', text: 'Súbele cinco kilos.' },
  { kind: 'command', text: 'Baja el peso.' },
  { kind: 'command', text: 'Agrega una de calentamiento.' },
  { kind: 'command', text: 'Agrega otra serie.' },
  { kind: 'command', text: 'Siguiente ejercicio.' },
  { kind: 'command', text: 'Ya terminé este ejercicio, vamos con el siguiente.' },
  { kind: 'command', text: 'Más descanso.' },
  { kind: 'command', text: 'Deshacer.' },
  { kind: 'dictation', text: 'Hice 10 repeticiones con 80 kilos.' },
  { kind: 'dictation', text: 'Serie 1: hice 8 reps con 32,5 kilos.' },
  { kind: 'dictation', text: 'Ya me tomé la creatina de hoy.' },
  { kind: 'dictation', text: 'Hice 12 repeticiones con 20 kilos en la serie 2.' },
  { kind: 'dictation', text: 'Terminé el press banca.' },
];

/** Where a phrase was recorded: what decides whether a recogniser survives the gym. */
export const AMBIENTS = ['quiet', 'music', 'gym'] as const;
export type Ambient = (typeof AMBIENTS)[number];
