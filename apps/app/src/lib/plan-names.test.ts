import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18n } from '#lib/i18n';
import { dayLabel, dayNameToSave, focusLabel, programAbout, programLabel, programNameToSave, renamedForDay } from './plan-names';

const inLanguage = (l: 'es' | 'en' | 'pt') => vi.spyOn(i18n, 'locale', 'get').mockReturnValue(l);
afterEach(() => vi.restoreAllMocks());

describe('plan names', () => {
  it('shows a starting program in the reader\'s language, whichever it was stored in', () => {
    inLanguage('es');
    expect(dayLabel('Thursday')).toBe('Jueves');
    expect(focusLabel('Quads + Adductors')).toBe('Cuádriceps + Aductores');
    inLanguage('en');
    expect(dayLabel('Miércoles')).toBe('Wednesday');
    expect(focusLabel('Piernas + Glúteos')).toBe('Legs + Glutes');
    inLanguage('pt');
    expect(dayLabel('Monday')).toBe('Segunda');
    expect(focusLabel('Back + Biceps')).toBe('Costas + Bíceps');
  });

  it('renames a routine called after its weekday when it moves, and no other', () => {
    inLanguage('es');
    expect(renamedForDay('Monday', [6])).toBe('Sábado');
    expect(renamedForDay('Lunes', [1, 4])).toBe('Lunes');
    expect(renamedForDay('Lunes', [])).toBe('Lunes');
    expect(renamedForDay('Pierna', [6])).toBe('Pierna');
  });

  it('shows the days of a template in the reader\'s language and keeps their letter', () => {
    inLanguage('es');
    expect(['Full Body A', 'Upper B', 'Lower A', 'Push', 'Pull', 'Legs'].map(dayLabel)).toEqual(['Cuerpo completo A', 'Torso B', 'Pierna A', 'Empuje', 'Tirón', 'Piernas']);
    expect(dayNameToSave('Torso B', 'Upper B')).toBe('Upper B');
    expect(dayNameToSave(' Mi torso ', 'Upper B')).toBe('Mi torso');
    expect(dayNameToSave('', 'Upper B')).toBe('Upper B');
    inLanguage('en');
    expect(dayLabel('Upper B')).toBe('Upper B');
  });

  it('shows a day added in another language in the reader\'s, and keeps a longer name', () => {
    inLanguage('es');
    expect(dayLabel('Dia 5')).toBe('Día 5');
    expect(dayLabel('Day 12')).toBe('Día 12');
    expect(dayLabel('Day 5 heavy')).toBe('Day 5 heavy');
    expect(dayNameToSave('Día 5', 'Dia 5')).toBe('Dia 5');
    inLanguage('en');
    expect(dayLabel('Día 5')).toBe('Day 5');
  });

  it('leaves what a person wrote as it is', () => {
    inLanguage('es');
    expect(dayLabel('Upper chest')).toBe('Upper chest');
    expect(dayLabel('Monday heavy')).toBe('Monday heavy');
    expect(focusLabel('Chest + mobility')).toBe('Chest + mobility');
    expect(focusLabel('')).toBe('');
  });

  it('names the templates in the reader\'s language and leaves other programs alone', () => {
    inLanguage('es');
    expect(programLabel('Female Glute Focus 5-Day')).toBe('Glúteos y pierna');
    expect(programLabel('Mi rutina')).toBe('Mi rutina');
    inLanguage('en');
    expect(programAbout({ name: 'Full Body 3-Day', description: 'Tres días de cuerpo completo, ideal para empezar.', isTemplate: true })).toMatch(/^Three full-body days/);
    expect(programAbout({ name: 'Full Body 3-Day', description: 'My notes', isTemplate: false })).toBe('My notes');
  });

  it('saving a name nobody touched keeps the stored one', () => {
    inLanguage('es');
    expect(programNameToSave('Glúteos y pierna', 'Female Glute Focus 5-Day')).toBe('Female Glute Focus 5-Day');
    expect(programNameToSave('  ', 'Female Glute Focus 5-Day')).toBe('Female Glute Focus 5-Day');
    expect(programNameToSave('Mi rutina ', 'Female Glute Focus 5-Day')).toBe('Mi rutina');
  });
});
