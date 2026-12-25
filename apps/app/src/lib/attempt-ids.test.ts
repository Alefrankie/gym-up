import { describe, expect, it } from 'vitest';
import { attemptIds } from './attempt-ids';

describe('attemptIds', () => {
  it('repeats the id for the same content until it worked', () => {
    const ids = attemptIds();
    const first = ids.for({ name: 'Creatina' });
    expect(ids.for({ name: 'Creatina' })).toBe(first);
    expect(ids.for({ name: 'Magnesio' })).not.toBe(first);
    ids.done({ name: 'Creatina' });
    expect(ids.for({ name: 'Creatina' })).not.toBe(first);
  });
});
