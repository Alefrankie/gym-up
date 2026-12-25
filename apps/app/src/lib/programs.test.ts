import { describe, expect, it } from 'vitest';
import type { ProgramDetailDto } from '@gym-up/contracts';
import { mergeProgram } from './programs';

type Day = ProgramDetailDto['routines'][number];
const day = (id: string, focus = ''): Day => ({ id, dayNumber: 1, name: id, focus, notes: null, weekday: null, weekdays: [], exercises: [] }) as unknown as Day;
const program = (routines: Day[], name = 'Plan') => ({ id: 'p', name, description: null, routines }) as unknown as ProgramDetailDto;
const shape = (r: { routines: { id?: string; focus: string }[] }) => r.routines.map((x) => `${x.id}${x.focus ? `:${x.focus}` : ''}`);

describe('mergeProgram', () => {
  const base = program([day('a'), day('b')]);

  it('saves what was edited here and nothing else when the server did not change', () => {
    expect(shape(mergeProgram(base, { routines: [day('a', 'x'), day('b')] }, base))).toEqual(['a:x', 'b']);
    expect(shape(mergeProgram(base, { routines: [day('b')] }, base))).toEqual(['b']);
    expect(shape(mergeProgram(base, { routines: [day('b'), day('a')] }, base))).toEqual(['b', 'a']);
    expect(shape(mergeProgram(base, { routines: [day('a'), day('b'), day('c')] }, base))).toEqual(['a', 'b', 'c']);
  });

  it('keeps a day added, edited or removed on another device', () => {
    const server = program([day('a'), day('b', 'theirs'), day('new')]);
    expect(shape(mergeProgram(base, { routines: [day('a', 'mine'), day('b')] }, server))).toEqual(['a:mine', 'b:theirs', 'new']);
    expect(shape(mergeProgram(base, { routines: [day('a', 'mine'), day('b')] }, program([day('a')])))).toEqual(['a:mine']);
    expect(shape(mergeProgram(base, { routines: [day('b'), day('a')] }, server))).toEqual(['b:theirs', 'a', 'new']);
    expect(shape(mergeProgram(base, { routines: [day('b')] }, server))).toEqual(['b:theirs', 'new']);
  });

  it('keeps the edit made here when both edited the same day, or the other device removed it', () => {
    expect(shape(mergeProgram(base, { routines: [day('a', 'mine'), day('b')] }, program([day('a', 'theirs'), day('b')])))).toEqual(['a:mine', 'b']);
    expect(shape(mergeProgram(base, { routines: [day('a', 'mine'), day('b')] }, program([day('b')])))).toEqual(['b', 'a:mine']);
  });

  it('changes the name only when it was changed here', () => {
    const server = program(base.routines, 'Renamed there');
    expect(mergeProgram(base, { name: 'Plan', routines: base.routines }, server).name).toBe('Renamed there');
    expect(mergeProgram(base, { name: 'Mine', routines: base.routines }, server).name).toBe('Mine');
    expect(mergeProgram(base, { routines: base.routines }, server).name).toBe('Renamed there');
  });
});
