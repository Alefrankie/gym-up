import * as common from './messages/common';
import * as programs from './messages/programs';
import { pt as programsPt } from './messages/programs-pt';
import * as recipes from './messages/recipes';
import * as social from './messages/social';
import { pt as socialPt } from './messages/social-pt';
import * as workout from './messages/workout';
import { pt as workoutPt } from './messages/workout-pt';

/**
 * Spanish, English, and European Portuguese (pt-PT) UI text. The device language picks the default; Settings can pin one.
 *
 * `t('area.key', { n: 3 })` replaces `{n}` in the text. Plurals use two keys, `….one` and `….other`,
 * through `tn('area.key', n)`. Reading `t` inside markup is reactive: switching language repaints at once.
 */
export type Locale = 'es' | 'en' | 'pt';
export type LocalePreference = Locale | 'system';

const es = { ...common.es, ...workout.es, ...programs.es, ...social.es, ...recipes.es };
const en: Record<keyof typeof es, string> = { ...common.en, ...workout.en, ...programs.en, ...social.en, ...recipes.en };
const pt: Record<keyof typeof es, string> = { ...common.pt, ...workoutPt, ...programsPt, ...socialPt, ...recipes.pt };
const TABLES: Record<Locale, Record<keyof typeof es, string>> = { es, en, pt };
export type MessageKey = keyof typeof es;

const KEY = 'gymup.locale';

/** Portuguese (pt-PT) for any Portuguese locale (pt-PT, pt-BR…), Spanish for es*, English for everything else. */
function deviceLocale(): Locale {
  const lang = (typeof navigator !== 'undefined' && (navigator.languages?.[0] ?? navigator.language)) || 'es';
  const lower = lang.toLowerCase();
  if (lower.startsWith('pt')) return 'pt';
  if (lower.startsWith('es')) return 'es';
  return 'en';
}

function readPreference(): LocalePreference {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'es' || v === 'en' || v === 'pt' ? v : 'system';
  } catch {
    return 'system';
  }
}

export const htmlLang = (locale: Locale): string => (locale === 'pt' ? 'pt-PT' : locale);

class I18n {
  preference = $state<LocalePreference>(readPreference());
  readonly locale: Locale = $derived(this.preference === 'system' ? deviceLocale() : this.preference);

  set(preference: LocalePreference) {
    this.preference = preference;
    try {
      if (preference === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, preference);
    } catch {
      /* private mode: the choice lasts for this session only */
    }
    if (typeof document !== 'undefined') document.documentElement.lang = htmlLang(this.locale);
  }
}

export const i18n = new I18n();

export function t(key: MessageKey, params?: Record<string, string | number>): string {
  const table = TABLES[i18n.locale];
  let text: string = table[key] ?? es[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}

/** Picks `key.one` for 1 and `key.other` otherwise, with `{n}` filled in. */
export function tn(key: string, n: number, params?: Record<string, string | number>): string {
  return t(`${key}.${n === 1 ? 'one' : 'other'}` as MessageKey, { n, ...params });
}

/** BCP 47 tag for dates and numbers in the current language. */
export const dateLocale = () => (i18n.locale === 'pt' ? 'pt-PT' : i18n.locale === 'en' ? 'en' : 'es');
