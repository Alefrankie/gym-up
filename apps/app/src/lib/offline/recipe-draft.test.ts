import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => new Map<string, unknown>());
vi.mock('./idb', () => ({
  kv: {
    get: async (k: string) => store.get(k),
    set: async (k: string, v: unknown) => void store.set(k, v),
    delete: async (k: string) => void store.delete(k),
    keys: async (p: string) => [...store.keys()].filter((k) => k.startsWith(p)),
  },
}));

import { clearRecipeDrafts, loadRecipeDraft, saveRecipeDraft, type RecipeDraft } from './recipe-draft';

const blank: RecipeDraft = {
  id: 'r1', title: '', description: '', prep: '', cook: '', servings: '2', cover: null,
  ingredients: [{ key: 'i', quantity: '', unit: '', name: '', optional: false, substitutes: [] }],
  steps: [{ key: 's', text: '', minutes: '' }], tags: [], macrosOn: false, macros: { calories: '', protein: '', carbs: '', fat: '' },
};

describe('recipe draft', () => {
  beforeEach(() => store.clear());

  it('comes back as it was left, only for its author', async () => {
    const draft = { ...blank, title: 'Lentejas' };
    await saveRecipeDraft('ana', draft);
    expect(await loadRecipeDraft('ana')).toEqual(draft);
    expect(await loadRecipeDraft('leo')).toBeNull();
  });
  it('is not kept while the form is empty, and is forgotten once emptied', async () => {
    await saveRecipeDraft('ana', blank);
    expect(store.size).toBe(0);
    await saveRecipeDraft('ana', { ...blank, steps: [{ key: 's', text: 'Cocer', minutes: '' }] });
    expect(store.size).toBe(1);
    await saveRecipeDraft('ana', blank);
    expect(store.size).toBe(0);
  });
  it('ignores a copy with another shape', async () => {
    store.set('draft:recipe:ana', { v: 0, draft: { title: 'x' } });
    expect(await loadRecipeDraft('ana')).toBeNull();
  });
  it('goes away on sign out, without touching the rest', async () => {
    await saveRecipeDraft('ana', { ...blank, title: 'Lentejas' });
    store.set('cache:/programs', 1);
    await clearRecipeDrafts();
    expect([...store.keys()]).toEqual(['cache:/programs']);
  });
});
