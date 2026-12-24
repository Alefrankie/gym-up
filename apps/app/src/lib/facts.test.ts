import { expect, it } from 'vitest';
import { facts } from './facts';

it('only lets a line break after a dot or inside a long fact', () => {
  const line = facts('Pecho + Espalda + Hombros', null, '6 ejercicios', false, '≈ 40 min', undefined, '');
  expect(line.split(' ')).toEqual(['Pecho', '+', 'Espalda', '+', 'Hombros\u00A0·', '6\u00A0ejercicios\u00A0·', '≈\u00A040\u00A0min']);
});
