import { describe, expect, it } from 'vitest';
import { fitExercises, fitLines } from './share-card';

const upTo = (n: number) => (s: string) => s.length <= n;

describe('fitLines', () => {
  it('keeps a text that fits in one line', () => expect(fitLines('Torso A', 2, upTo(10))).toEqual(['Torso A']));
  it('breaks between words', () => expect(fitLines('Empuje pesado', 2, upTo(8))).toEqual(['Empuje', 'pesado']));
  it('says that something was left out', () => {
    const lines = fitLines('uno dos tres cuatro', 2, upTo(7));
    expect(lines).toEqual(['uno dos', 'tres…']);
  });
  it('cuts one word longer than the line', () => expect(fitLines('Hipertrofia', 1, upTo(6))).toEqual(['Hiper…']));
  it('takes an empty text', () => expect(fitLines('  ', 2, upTo(6))).toEqual([]));
});

describe('fitExercises', () => {
  it('shows all when there is room', () => expect(fitExercises([1, 2, 3], 5)).toEqual({ shown: [1, 2, 3], more: 0 }));
  it('counts the ones left out, in the room of the last one', () => expect(fitExercises([1, 2, 3, 4, 5, 6, 7], 5)).toEqual({ shown: [1, 2, 3, 4], more: 3 }));
});
