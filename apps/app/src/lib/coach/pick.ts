import type { AddressForm, CoachTone } from '@gym-up/contracts';
import { LINES, type CoachEvent, type CoachLocale, type Line, type TimeOfDay } from './lines';

/** Values the lines can drop in: `{exercise}`, `{weight}`, `{reps}`, `{prevWeight}`, `{prevReps}` (the previous set today), `{restSeconds}`, `{name}`. */
export type CoachVars = Partial<Record<'exercise' | 'weight' | 'reps' | 'prevWeight' | 'prevReps' | 'restSeconds' | 'name', string | number>>;

export interface PickOptions {
  tone: CoachTone;
  addressForm: AddressForm;
  /** App language. `gymrat` speaks Spanish and Portuguese (in English it falls back to Spanish). */
  locale: CoachLocale;
  vars?: CoachVars;
  now?: Date;
  /** Templates said lately for this event; they are skipped while others are left. */
  recent?: readonly string[];
  random?: () => number;
}

export interface PickedLine {
  /** The catalog entry, before filling in names and gender (what the anti-repeat history keeps). */
  template: string;
  text: string;
  /** Language of the line, for the voice. */
  locale: CoachLocale;
  tone: CoachTone;
}

const VAR = /\{(\w+)\}/g;
// `{m|f}`: the words that agree with how the user wants to be addressed.
const GENDER = /\{([^{}|]*)\|([^{}|]*)\}/g;

export function timeOfDay(d: Date): TimeOfDay {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 20) return 'afternoon';
  return 'night';
}

export const lineText = (l: Line): string => (typeof l === 'string' ? l : l.text);

/** Names a line needs; it is only picked when all of them are known. */
export const lineVars = (text: string): string[] => [...text.replaceAll(GENDER, '').matchAll(VAR)].map((m) => m[1]!);

/** Fills in the gender words (the user's form, else the other one) and the values. */
export function render(template: string, addressForm: AddressForm, vars: CoachVars = {}): string {
  const i = addressForm === 'f' ? 1 : 0;
  return template
    .replaceAll(GENDER, (...m: string[]) => m[1 + i] || m[2 - i]!)
    .replaceAll(VAR, (whole, key: string) => {
      const v = vars[key as keyof CoachVars];
      return v === undefined ? whole : String(v);
    });
}

function eligible(l: Line, vars: CoachVars, time: TimeOfDay): boolean {
  if (typeof l !== 'string' && l.time !== time) return false;
  return lineVars(lineText(l)).every((k) => vars[k as keyof CoachVars] !== undefined && vars[k as keyof CoachVars] !== '');
}

/**
 * Where to look for a line, in order: the chosen tone in the app language, then `normal`, then Spanish.
 * `gymrat` exists in Spanish and European Portuguese, so English falls back to Spanish.
 */
export function lookupChain(tone: CoachTone, locale: CoachLocale): [CoachTone, CoachLocale][] {
  const chain: [CoachTone, CoachLocale][] =
    tone === 'gymrat' ? [['gymrat', locale === 'en' ? 'es' : locale]] : [[tone, locale]];
  chain.push(['normal', locale], ['normal', 'es']);
  return chain;
}

/**
 * What the voice studio adds to the built-in catalog at runtime: approved added lines (as templates, by tone,
 * language and event) and edited texts (original rendering to new text).
 */
export interface CatalogExtras {
  lines: { tone: CoachTone; locale: CoachLocale; event: CoachEvent; template: string }[];
  overrides: Map<string, string>;
}

let extras: CatalogExtras = { lines: [], overrides: new Map() };

export function setCatalogExtras(next: CatalogExtras) {
  extras = next;
}

/** The built-in lines of a tone, language and event, plus the ones added in the voice studio. */
export function linesFor(tone: CoachTone, locale: CoachLocale, event: CoachEvent): Line[] {
  const added = extras.lines.filter((l) => l.tone === tone && l.locale === locale && l.event === event).map((l) => l.template);
  return [...(LINES[tone][locale]?.[event] ?? []), ...added];
}

/** The text a rendered line says now (an edit from the voice studio, or itself). */
export const currentText = (rendered: string): string => extras.overrides.get(rendered) ?? rendered;

/** A random line for the event, skipping the recent ones; null when the catalog has nothing usable. */
export function pickLine(event: CoachEvent, o: PickOptions): PickedLine | null {
  const vars = o.vars ?? {};
  const time = timeOfDay(o.now ?? new Date());
  const random = o.random ?? Math.random;
  const recent = new Set(o.recent ?? []);
  for (const [tone, locale] of lookupChain(o.tone, o.locale)) {
    const ok = linesFor(tone, locale, event).filter((l) => eligible(l, vars, time)).map(lineText);
    if (!ok.length) continue;
    const fresh = ok.filter((t) => !recent.has(t));
    const pool = fresh.length ? fresh : ok;
    const template = pool[Math.floor(random() * pool.length)]!;
    return { template, text: currentText(render(template, o.addressForm, vars)), locale, tone };
  }
  return null;
}
