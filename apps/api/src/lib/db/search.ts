// src/lib/db/search.ts
//
// Text search the way people type: no accents, any case, words in any order.
//
// It uses `instr`, not LIKE: SQLite's LIKE only ignores case in plain letters, treats `%` and `_` as wildcards, and
// D1 refuses a LIKE pattern longer than 50 bytes.

import { and, sql, type Column, type SQL } from 'drizzle-orm';

/** The marked letters of Spanish and Portuguese. Each one nests two levels, and D1 stops at 100. */
const PLAIN: Record<string, string> = {
  a: 'áàâãÁÀÂÃ',
  e: 'éêÉÊ',
  i: 'íÍ',
  o: 'óôõÓÔÕ',
  u: 'úüÚÜ',
  n: 'ñÑ',
  c: 'çÇ',
};
const PAIRS = Object.entries(PLAIN).flatMap(([plain, marked]) => [...marked].map((m) => [m, plain] as const));

/** Beyond this many words a search cannot get any narrower in practice. */
const MAX_WORDS = 8;

const plain = (text: string) => PAIRS.reduce((s, [from, to]) => s.replaceAll(from, to), text.normalize('NFC')).toLowerCase();

/** The column in lower case and without accents. */
const plainColumn = (column: Column): SQL =>
  sql`${sql.raw('replace('.repeat(PAIRS.length))}lower(${column})${sql.raw(PAIRS.map(([from, to]) => `,'${from}','${to}')`).join(''))}`;

/** `column` contains `word`, which must come from `everyWord`. */
export const contains = (column: Column, word: string): SQL => sql`instr(${plainColumn(column)}, ${word}) > 0`;

/** Every word of what the person typed must satisfy `match`. Undefined when nothing was typed. */
export function everyWord(typed: string, match: (word: string) => SQL): SQL | undefined {
  const words = [...new Set(plain(typed).split(/\s+/).filter(Boolean))].slice(0, MAX_WORDS);
  return and(...words.map(match));
}
