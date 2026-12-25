import { describe, expect, it } from 'vitest';
import { createExerciseRequestSchema } from './library';

const create = (videoUrl: string) =>
  createExerciseRequestSchema.safeParse({ name: 'Remo', primaryMuscle: 'lats', equipment: 'barbell', videoUrl }).success;

describe('exercise video link', () => {
  it('takes web links only: other members open them', () => {
    expect(create('https://youtube.com/watch?v=1')).toBe(true);
    expect(create('http://example.com')).toBe(true);
    expect(create('javascript:alert(1)')).toBe(false);
    expect(create(' JavaScript://example.com/%0aalert(1)')).toBe(false);
    expect(create('data:text/html,x')).toBe(false);
  });
});
