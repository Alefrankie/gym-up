import { describe, expect, it } from 'vitest';
import { coachTextProblems, coachToneSchema, type CoachTone } from '@gym-up/contracts';
import { COACH_EVENTS, LINES, type CoachLocale, type Line } from './lines';
import { lineText, lineVars, lookupChain, pickLine, render, timeOfDay } from './pick';
import { pickMaleVoice } from './male-voice';

const TONES: CoachTone[] = ['flower', 'normal', 'gymrat'];
const all = (): { tone: CoachTone; locale: CoachLocale; text: string }[] =>
  TONES.flatMap((tone) =>
    (Object.entries(LINES[tone]) as [CoachLocale, Record<string, Line[]>][]).flatMap(([locale, events]) =>
      Object.values(events).flatMap((lines) => lines.map((l) => ({ tone, locale, text: lineText(l) }))),
    ),
  );
const noon = new Date(2026, 9, 30, 13, 0);

describe('coach tones', () => {
  it('are only normal, flower and gymrat (the hard tone is gone)', () => {
    expect([...coachToneSchema.options].sort()).toEqual(['flower', 'gymrat', 'normal']);
    expect(Object.keys(LINES).sort()).toEqual(['flower', 'gymrat', 'normal']);
  });
});

describe('coach catalog', () => {
  it('has at least 25 Spanish lines per tone and event, 40 for gymrat', () => {
    for (const tone of TONES) {
      for (const event of COACH_EVENTS) {
        const n = LINES[tone].es?.[event].length ?? 0;
        expect(n, `${tone}/${event}`).toBeGreaterThanOrEqual(tone === 'gymrat' ? 40 : 25);
      }
    }
  });

  it('has English lines for every tone and event except gymrat, which falls back to Spanish', () => {
    expect(LINES.gymrat.en).toBeUndefined();
    for (const tone of TONES.filter((t) => t !== 'gymrat')) {
      for (const event of COACH_EVENTS) expect(LINES[tone].en?.[event].length ?? 0, `${tone}/${event}`).toBeGreaterThanOrEqual(10);
    }
  });

  it('has Portuguese (pt-PT) lines for every tone and event, including gymrat', () => {
    for (const tone of TONES) {
      for (const event of COACH_EVENTS) {
        const n = LINES[tone].pt?.[event].length ?? 0;
        expect(n, `${tone}/pt/${event}`).toBeGreaterThanOrEqual(tone === 'gymrat' ? 25 : 12);
      }
    }
  });

  it('always has more than ten lines that need no value, so the anti-repeat never runs dry', () => {
    for (const tone of TONES) {
      for (const locale of ['es', 'pt'] as const) {
        for (const event of COACH_EVENTS) {
          const plain = (LINES[tone][locale]?.[event] ?? []).filter((l) => typeof l === 'string' && !lineVars(l).length);
          expect(plain.length, `${tone}/${locale}/${event}`).toBeGreaterThan(10);
        }
      }
    }
  });

  it('has no duplicates within a tone and event', () => {
    for (const tone of TONES) {
      for (const [locale, events] of Object.entries(LINES[tone])) {
        for (const [event, lines] of Object.entries(events)) {
          const texts = lines.map(lineText);
          expect(new Set(texts).size, `${tone}/${locale}/${event}`).toBe(texts.length);
        }
      }
    }
  });

  it('only uses known placeholders and complete gender forms', () => {
    const known = new Set(['exercise', 'weight', 'reps', 'prevWeight', 'prevReps', 'restSeconds', 'name']);
    for (const { text } of all()) {
      for (const v of lineVars(text)) expect(known.has(v), text).toBe(true);
      for (const m of text.matchAll(/\{([^{}]*\|[^{}]*)\}/g)) {
        const parts = m[1]!.split('|');
        expect(parts.length, text).toBe(2);
        expect(parts.every((p) => p.trim().length > 0), text).toBe(true);
      }
    }
  });

  it('passes the content rules: no emojis or long dashes, no slurs, bodies, disability, threats or pain', () => {
    for (const { tone, text } of all()) {
      const problems = coachTextProblems(text, tone, { template: true }).filter((p) => p.kind !== 'swearing');
      expect(problems, text).toEqual([]);
    }
  });

  it('blocks the things the rules name, wherever they appear', () => {
    expect(coachTextProblems('Eres un gordo', 'gymrat')).toContainEqual({ kind: 'blocked', word: 'gordo' });
    expect(coachTextProblems('Sigue aunque duela', 'gymrat')).toContainEqual({ kind: 'blocked', word: 'aunque duela' });
    expect(coachTextProblems('Estás lesionado, sigue', 'normal')).toContainEqual({ kind: 'blocked', word: 'lesion' });
    expect(coachTextProblems('Continua mesmo que doa', 'gymrat')).toContainEqual({ kind: 'blocked', word: 'mesmo que doa' });
    expect(coachTextProblems('Tens lesão, continua', 'normal')).toContainEqual({ kind: 'blocked', word: 'lesao' });
    expect(coachTextProblems('Eres marico', 'gymrat')).toContainEqual({ kind: 'blocked', word: 'eres marico' });
    expect(coachTextProblems('¡Dale, marico!', 'gymrat')).toEqual([]);
    expect(coachTextProblems('Dale 💪', 'normal')).toContainEqual({ kind: 'emoji' });
    expect(coachTextProblems('Hola {name}', 'normal')).toContainEqual({ kind: 'tokens' });
  });

  it('keeps gymrat street: most of its lines swear or use street slang (ES and PT-PT)', () => {
    const streetEs = /(coño|carajo|verga|vergación|mierda|bolas|pendej\w*|marico|marica|mamagüevo|mariquera\w*|güevón|güevona|pajúo|pajúa|ladilla|vaina|chamo|chama|pana|épale|na’ guará|becerr[oa]|mojón|jod\w+|flojo|floja|flojera)/iu;
    for (const event of COACH_EVENTS) {
      const lines = LINES.gymrat.es![event].map(lineText);
      const share = lines.filter((l) => streetEs.test(l)).length / lines.length;
      expect(share, `es/${event}`).toBeGreaterThan(0.6);
    }
    const streetPt = /(caralho|foda-se|porra|merda|raios|malta|pá|gajo|gaja|bora|fixe|fogo|seca|treta|rasca|brutal|bicho|monstro|máquina|besta|palhaçada|espetáculo|arrebent\w+|partir|despach\w+|põe-te|mete|mex[ea]|mexe-te|tás|tas|larga|acorda|puxa|vergonha|brincar)/iu;
    for (const event of COACH_EVENTS) {
      const lines = LINES.gymrat.pt![event].map(lineText);
      const share = lines.filter((l) => streetPt.test(l)).length / lines.length;
      expect(share, `pt/${event}`).toBeGreaterThan(0.6);
    }
  });

  it('keeps swearing and street slang to gymrat', () => {
    for (const { tone, text } of all().filter((l) => l.tone !== 'gymrat')) {
      expect(coachTextProblems(text, tone, { template: true }).filter((p) => p.kind === 'swearing'), `${tone}: ${text}`).toEqual([]);
    }
    expect(coachTextProblems('¡Coño, dale!', 'normal')).toContainEqual({ kind: 'swearing', word: 'coño' });
    expect(coachTextProblems('¡Coño, dale!', 'gymrat')).toEqual([]);
    expect(coachTextProblems('Bora lá, caralho!', 'normal')).toContainEqual({ kind: 'swearing', word: 'caralho' });
    expect(coachTextProblems('Bora lá, caralho!', 'gymrat')).toEqual([]);
  });
});

describe('rendering the whole catalog', () => {
  it('never leaves a placeholder, a gender alternative or a raw token, for any address form', () => {
    const vars = { exercise: 'Sentadilla', weight: '40 kg', reps: 8, prevWeight: '45 kg', prevReps: 10, restSeconds: 90, name: 'Ana' };
    for (const { tone, locale, text } of all()) {
      for (const form of ['m', 'f'] as const) {
        const out = render(text, form, vars);
        expect(/[{}|]/.test(out), `${tone}/${locale}/${form}: ${out}`).toBe(false);
        expect(/\bneutral\b/i.test(out), `${tone}/${locale}/${form}: ${out}`).toBe(false);
      }
    }
  });
});

describe('render', () => {
  it('picks the address form, falling back to the other one when a form is missing', () => {
    const tpl = 'Estás {cansado|cansada}.';
    expect(render(tpl, 'm')).toBe('Estás cansado.');
    expect(render(tpl, 'f')).toBe('Estás cansada.');
    expect(render('Hola {|chama}', 'm')).toBe('Hola chama');
    expect(render('Hola {chamo|}', 'f')).toBe('Hola chamo');
  });

  it('fills in values', () => {
    expect(render('{exercise} con {weight}, {name}', 'm', { exercise: 'Sentadilla', weight: '40 kg', name: 'Ana' })).toBe('Sentadilla con 40 kg, Ana');
  });
});

describe('pickLine', () => {
  const base = { addressForm: 'm' as const, locale: 'es' as const, now: noon };

  it('picks from the chosen tone and event', () => {
    for (const tone of TONES) {
      for (const event of COACH_EVENTS) {
        const line = pickLine(event, { ...base, tone });
        expect(line?.tone, `${tone}/${event}`).toBe(tone);
        expect(LINES[tone].es![event].map(lineText)).toContain(line!.template);
      }
    }
  });

  it('skips lines that need values nobody passed, and fills the ones it can', () => {
    for (let i = 0; i < 200; i++) {
      const line = pickLine('weightDrop', { ...base, tone: 'gymrat', random: () => i / 200 });
      expect(line!.text).not.toMatch(/\{\w+\}/);
    }
    const withVars = new Set<string>();
    for (let i = 0; i < 200; i++) withVars.add(pickLine('weightDrop', { ...base, tone: 'gymrat', vars: { weight: '20 kg', exercise: 'Curl' }, random: () => i / 200 })!.text);
    expect([...withVars].some((t) => t.includes('20 kg'))).toBe(true);
  });

  it('only uses time-of-day lines at that time', () => {
    const morning = new Date(2026, 9, 30, 8, 0);
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) seen.add(pickLine('home', { ...base, tone: 'flower', now: noon, random: () => i / 400 })!.template);
    expect(seen.has('Buenos días, mi amor. Que el sol te dé fuerza hoy.')).toBe(false);
    const am = new Set<string>();
    for (let i = 0; i < 400; i++) am.add(pickLine('home', { ...base, tone: 'flower', now: morning, random: () => i / 400 })!.template);
    expect(am.has('Buenos días, mi amor. Que el sol te dé fuerza hoy.')).toBe(true);
    expect(timeOfDay(new Date(2026, 9, 30, 2, 0))).toBe('night');
  });

  it('does not repeat the last ten lines of the event', () => {
    const recent: string[] = [];
    for (let i = 0; i < 60; i++) {
      const line = pickLine('restLong', { ...base, tone: 'flower', recent: recent.slice(0, 10) })!;
      expect(recent.slice(0, 10)).not.toContain(line.template);
      recent.unshift(line.template);
    }
  });

  it('repeats rather than going silent when every line was said lately', () => {
    const every = LINES.normal.es!.restLong.map(lineText);
    expect(pickLine('restLong', { ...base, tone: 'normal', recent: every })).not.toBeNull();
  });

  it('speaks gymrat in Spanish even when the app is in English', () => {
    const line = pickLine('home', { ...base, tone: 'gymrat', locale: 'en' })!;
    expect(line.locale).toBe('es');
    expect(line.tone).toBe('gymrat');
  });

  it('uses Portuguese (pt-PT) for every tone when the app is in Portuguese, including gymrat', () => {
    for (const tone of TONES) {
      const line = pickLine('home', { ...base, tone, locale: 'pt' })!;
      expect(line.locale, tone).toBe('pt');
      expect(line.tone, tone).toBe(tone);
      expect(LINES[tone].pt!.home.map(lineText)).toContain(line.template);
    }
  });

  it('uses English for the other tones when the app is in English', () => {
    for (const tone of TONES.filter((t) => t !== 'gymrat')) expect(pickLine('home', { ...base, tone, locale: 'en' })!.locale).toBe('en');
  });

  it('falls back to normal, then Spanish', () => {
    expect(lookupChain('flower', 'en')).toEqual([['flower', 'en'], ['normal', 'en'], ['normal', 'es']]);
    expect(lookupChain('gymrat', 'en')).toEqual([['gymrat', 'es'], ['normal', 'en'], ['normal', 'es']]);
    expect(lookupChain('gymrat', 'pt')).toEqual([['gymrat', 'pt'], ['normal', 'pt'], ['normal', 'es']]);
  });
});

describe('pickMaleVoice', () => {
  const v = (name: string, lang: string) => ({ name, lang, voiceURI: name }) as SpeechSynthesisVoice;

  it('prefers a male Venezuelan or Latin American voice and never a female one', () => {
    const voices = [v('Microsoft Helena - Spanish (Spain)', 'es-ES'), v('Paulina', 'es-MX'), v('Microsoft Pablo - Spanish (Spain)', 'es-ES'), v('Juan', 'es-MX')];
    expect(pickMaleVoice(voices, 'es')?.name).toBe('Juan');
    expect(pickMaleVoice([v('Microsoft Helena', 'es-ES'), v('Microsoft Pablo', 'es-ES')], 'es')?.name).toBe('Microsoft Pablo');
  });

  it('prefers a European Portuguese (pt-PT) male voice over pt-BR and ignores female voices', () => {
    const voices = [
      v('Microsoft Raquel - Portuguese (Portugal)', 'pt-PT'),
      v('Microsoft Antonio - Portuguese (Brazil)', 'pt-BR'),
      v('Microsoft Duarte - Portuguese (Portugal)', 'pt-PT'),
    ];
    expect(pickMaleVoice(voices, 'pt')?.name).toBe('Microsoft Duarte - Portuguese (Portugal)');
    expect(pickMaleVoice([v('Google português mulher', 'pt-PT'), v('pt-pt-x-jmn-local', 'pt-PT')], 'pt')?.name).toBe('pt-pt-x-jmn-local');
  });

  it('returns nothing when only female voices exist (the on-device male voice takes over)', () => {
    expect(pickMaleVoice([v('Paulina', 'es-MX'), v('Google español female', 'es-ES')], 'es')).toBeUndefined();
    expect(pickMaleVoice([v('Microsoft Raquel', 'pt-PT'), v('Google português feminino', 'pt-PT')], 'pt')).toBeUndefined();
  });

  it('knows Android male voices by id', () => {
    expect(pickMaleVoice([v('es-us-x-esc-local', 'es-US'), v('es-us-x-esd-local', 'es-US')], 'es')?.name).toBe('es-us-x-esd-local');
  });
});
