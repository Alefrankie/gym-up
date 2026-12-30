import { spokenNameScore } from './exercise-filter';
import { i18n } from '#lib/i18n';

export type WorkoutVoiceCommand =
  | { type: 'log-set'; setNumber?: number; reps: number; weight?: number; weightUnit?: 'kg' | 'lbs'; exercise?: string }
  | { type: 'next-exercise' }
  | { type: 'go-to-exercise'; query: string }
  | { type: 'mark-supplement'; query: string };

/** The parser reads Spanish and Portuguese: in English there is no command to offer. */
export const understandsVoice = (): boolean => i18n.locale !== 'en';

function normalize(text: string): string {
  return text
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const UNITS: Record<string, number> = {
  // Spanish
  cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18,
  diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23,
  veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
  // Portuguese (pt-PT + tolerant Whisper variants)
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, quatro: 4, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, quinze: 15,
  dezasseis: 16, dezesseis: 16, dezassete: 17, dezessete: 17, dezoito: 18, dezanove: 19, dezenove: 19,
};
const TENS: Record<string, number> = {
  // Spanish
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
  // Portuguese
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, oitenta: 80,
};
const HUNDREDS: Record<string, number> = {
  // Spanish
  cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300,
  cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600,
  setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900,
  // Portuguese
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300,
  quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600,
  setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900,
};

/** Reads one spelled-out number (0–999) starting at words[i]; returns its value and the words consumed. */
function readSpelledNumber(words: string[], i: number): { value: number; length: number } | null {
  let value = 0;
  let j = i;
  if (words[j]! in HUNDREDS) {
    value += HUNDREDS[words[j++]!]!;
    // Portuguese connects hundreds with "e" ("cento e vinte", "duzentos e cinco").
    if (words[j] === 'e' && j + 1 < words.length && (words[j + 1]! in TENS || words[j + 1]! in UNITS)) {
      j += 1;
    }
  }
  if (j < words.length && words[j]! in TENS) {
    value += TENS[words[j++]!]!;
    if ((words[j] === 'y' || words[j] === 'e') && j + 1 < words.length && words[j + 1]! in UNITS && UNITS[words[j + 1]!]! < 10) {
      value += UNITS[words[j + 1]!]!;
      j += 2;
    }
  } else if (j < words.length && words[j]! in UNITS) {
    value += UNITS[words[j++]!]!;
  }
  return j > i ? { value, length: j - i } : null;
}

/**
 * Offline recognisers spell numbers out: "treinta y dos coma cinco kilos" or "trinta e dois virgula cinco quilos"
 * becomes "32,5 kilos/quilos". Articles "un/una/um/uma" stay words unless right before a unit, so "una/uma serie"
 * is not rewritten.
 */
export function spelledNumbersToDigits(text: string): string {
  const words = text.split(' ');
  const out: string[] = [];
  for (let i = 0; i < words.length; ) {
    const whole = readSpelledNumber(words, i);
    const isArticle =
      whole &&
      whole.length === 1 &&
      ['un', 'una', 'um', 'uma'].includes(words[i]!) &&
      !/^(?:kilos?|quilos?|kg|libras?|repeticiones?|repeticoes?|repeticao|reps?)$/.test(words[i + 1] ?? '');
    if (!whole || isArticle) {
      out.push(words[i++]!);
      continue;
    }
    i += whole.length;
    let number = String(whole.value);
    if ((words[i] === 'coma' || words[i] === 'virgula' || words[i] === 'punto' || words[i] === 'ponto') && i + 1 < words.length) {
      const decimal = readSpelledNumber(words, i + 1);
      if (decimal) {
        number += `,${decimal.value}`;
        i += 1 + decimal.length;
      }
    } else if ((words[i] === 'y' || words[i] === 'e') && (words[i + 1] === 'medio' || words[i + 1] === 'meio' || words[i + 1] === 'meia')) {
      number += ',5';
      i += 2;
    }
    out.push(number);
  }
  return out.join(' ');
}

function parseNumber(value: string): number {
  return Number(value.replace(',', '.'));
}

const REPS_VERB = '(?:hice|he hecho|complete|registre|fiz|completei|registei|marquei)';
// "kilos" is also heard as "tilos" and "tillos".
const WEIGHT_UNIT = '(?:kg|kilos?|till?os|quilos?|kilogramos?|quilogramas?|lbs?|libras?)';

/**
 * Puts back together what a recogniser that writes numbers as digits (tinyasr, Whisper) splits or mishears in a
 * set spoken in Spanish. Each rule comes from transcriptions of the same recorded commands:
 * - "hice" sounds like the letters "I C" and like "y se": "IC8 repeticiones", "y C8", "y se 8" are "hice 8".
 * - A number said as tens and units comes in two pieces: "30 y 2,5 kilos" is 32,5 and "70 y 5" is 75.
 * - Spanish reads a decimal with "con" ("ocho con setenta y cinco"), so "hice 8 con 75 kilos" is written
 *   "hice 8,75 kilos". Reps are whole, so right after the verb the comma separates reps from weight.
 */
function repairHeardNumbers(text: string): string {
  return text
    .replace(/\b(?:ice?|[yi] (?:c|se)) ?(?=\d)/g, 'hice ')
    .replace(/\b(\d*[2-9]0) y ([1-9])(?!\d)/g, (_, tens: string, unit: string) => String(Number(tens) + Number(unit)))
    .replace(new RegExp(`\\b(${REPS_VERB}) (\\d+),(\\d+(?:[.,]\\d+)?) (?=${WEIGHT_UNIT}\\b)`), '$1 $2 con $3 ');
}

export function parseWorkoutVoiceCommand(input: string): WorkoutVoiceCommand | null {
  const text = repairHeardNumbers(
    spelledNumbersToDigits(normalize(input).replace(/(?<!\d)[.,:](?!\d)|[!?¿¡;]/g, ' ').replace(/\s+/g, ' ').trim()),
  );
  if (!text) return null;

  const supplement = text.match(
    /\b(?:ya\s+|ja\s+)?(?:me\s+)?(?:tome|he tomado|consumi|tomei|marcar)\s+(?:el\s+|la\s+|mi\s+|o\s+|a\s+|os\s+|as\s+|meu\s+|minha\s+)?(.+?)(?:\s+de hoy|\s+hoy|\s+de hoje|\s+hoje)?[.!]?$/,
  );
  if (supplement) {
    const query = supplement[1]!
      .replace(/\b(?:suplemento|suplementos|de hoy|de hoje)\b/g, '')
      .replace(/^(?:el|la|mi|o|a|os|as|meu|minha)\s+/, '')
      .trim();
    return { type: 'mark-supplement', query };
  }

  if (
    /\b(?:siguiente ejercicio|proximo ejercicio|pasa al siguiente|vamos con el siguiente|vamos al siguiente|termin[ea](?: de)? (?:este|el) ejercicio|acabe este ejercicio|acabe el ejercicio|proximo exercicio|exercicio seguinte|seguinte exercicio|passa(?:r)? (?:para o|ao) (?:seguinte|proximo)|vamos (?:para o|ao) (?:seguinte|proximo)|terminei (?:este|o) exercicio|acabei (?:este|o) exercicio)\b/.test(
      text,
    )
  ) {
    return { type: 'next-exercise' };
  }

  // Recognisers often hear "serie" as "seria", "seri" or "se dio"; "serie una/uma" keeps the article form.
  const setWord = text.match(/\b(?:seri[ea]?|se dio)\s*(\d+|un[oa]?|uma?)\b/)?.[1];
  const setNumber = setWord && /^\d+$/.test(setWord) ? setWord : setWord ? '1' : undefined;
  const repsMatch =
    text.match(/\b(\d+)\s*(?:repeticiones?|repeticoes?|repeticao|reps?|rex)\b/) ??
    text.match(new RegExp(`\\b${REPS_VERB}\\s+(\\d+)\\b`));
  if (!repsMatch) {
    // ES: "vamos con press de banca", "cambia a sentadilla", "ahora toca jalón al pecho".
    // PT: "ir para supino", "passa para o agachamento", "muda para a remada", "vamos para o peso morto".
    // The "a" of "pasa a" and "cambia a" merges with the vowel before it and is often not written.
    const goTo = text.match(
      /\b(?:ir (?:a|para)|ve a|vai para|vamos (?:a|con|para|com)|pasa(?:r|me)?(?: a)?|passa(?:r)? para|cambia(?:r|me)?(?: a)?|muda(?:r)? para|troca(?:r)? para|abre|abrir|ahora (?:toca|hago|voy con)|agora (?:e|faco|vou para|vou com)|toca|voy con|vou (?:para|com)|empiezo con|comeco com|sigo com|sigo con)\s+(?:al?\s+|aos?\s+|el\s+|la\s+|los\s+|las\s+|o\s+|a\s+|os\s+|as\s+)?(.+)$/,
    );
    const query = goTo?.[1]?.trim();
    return query ? { type: 'go-to-exercise', query } : null;
  }

  const weightMatch = text.match(new RegExp(`\\b(?:con|como|com|a)\\s*(\\d+(?:[.,]\\d+)?)\\s*(${WEIGHT_UNIT})\\b`));
  const weight = weightMatch ? parseNumber(weightMatch[1]!) : undefined;
  const weightUnit = weightMatch ? (/^(?:lb|lbs|libra|libras)$/.test(weightMatch[2]!) ? 'lbs' : 'kg') : undefined;
  // "hice 10 repeticiones de press de banca con 60 kilos" / "fiz 10 repeticoes de supino com 60 quilos".
  const afterReps = text.slice(repsMatch.index! + repsMatch[0].length);
  const exercise = afterReps
    .match(/^\s+(?:de|en|em|no|na|do|da)\s+(?:el\s+|la\s+|o\s+|a\s+)?(.+?)(?=\s+(?:con|como|com|a)\s*\d|\s+(?:seri[ea]|se dio)\b|$)/)?.[1]
    ?.trim();
  return {
    type: 'log-set',
    ...(setNumber ? { setNumber: Number(setNumber) } : {}),
    reps: Number(repsMatch[1]),
    ...(weight !== undefined ? { weight, weightUnit } : {}),
    ...(exercise && !/^\d/.test(exercise) ? { exercise } : {}),
  };
}

export type ExerciseMatch<T> = { kind: 'match'; exercise: T } | { kind: 'ambiguous'; options: T[] } | { kind: 'none' };

/**
 * Finds the exercise a spoken phrase names among the ones in this workout, by its English, Spanish or Portuguese
 * name or aliases, tolerating accents and speech-to-text slips. Two close candidates ("press" with bench and
 * shoulder press in the session) come back as ambiguous rather than guessed.
 */
export function matchSpokenExercise<T extends { exerciseName: string }>(query: string, exercises: readonly T[]): ExerciseMatch<T> {
  const ranked = exercises
    .map((exercise) => ({ exercise, score: spokenNameScore(exercise.exerciseName, query) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);
  if (!ranked.length) return { kind: 'none' };
  const [top, second] = ranked;
  if (second && second.score >= top!.score * 0.85) {
    return { kind: 'ambiguous', options: ranked.filter((r) => r.score >= top!.score * 0.85).map((r) => r.exercise) };
  }
  return { kind: 'match', exercise: top!.exercise };
}

export function normalizeSupplementName(name: string): string {
  return normalize(name).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
