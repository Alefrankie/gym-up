import type { RecipeTag } from '@gym-up/contracts';
import { kv } from './idb';

/** The recipe form as it was left: a long text nobody wants to write twice after a stray tap or a call. */
export interface RecipeDraft {
  /** The recipe's id: publishing again after a lost answer must reach the same recipe. */
  id: string;
  title: string;
  description: string;
  prep: string;
  cook: string;
  servings: string;
  cover: Blob | null;
  ingredients: { key: string; quantity: string; unit: string; name: string; optional: boolean; substitutes: { key: string; name: string }[] }[];
  steps: { key: string; text: string; minutes: string }[];
  tags: RecipeTag[];
  macrosOn: boolean;
  macros: { calories: string; protein: string; carbs: string; fat: string };
}

const PREFIX = 'draft:recipe:';
/** Changes with the shape above, so an older copy is ignored instead of breaking the form. */
const VERSION = 1;

/** Whether there is anything worth keeping. */
export const hasContent = (d: RecipeDraft): boolean =>
  Boolean(
    d.title.trim() ||
      d.description.trim() ||
      d.prep.trim() ||
      d.cook.trim() ||
      d.cover ||
      d.tags.length ||
      d.ingredients.some((i) => i.name.trim() || i.quantity.trim() || i.unit.trim()) ||
      d.steps.some((s) => s.text.trim()) ||
      Object.values(d.macros).some((m) => m.trim()),
  );

export async function loadRecipeDraft(userId: string): Promise<RecipeDraft | null> {
  const saved = await kv.get<{ v?: number; draft?: RecipeDraft }>(PREFIX + userId);
  return saved?.v === VERSION && saved.draft ? saved.draft : null;
}

/** Keeps the form on this phone; one left empty is forgotten. */
export async function saveRecipeDraft(userId: string, draft: RecipeDraft): Promise<void> {
  if (hasContent(draft)) await kv.set(PREFIX + userId, { v: VERSION, draft });
  else await dropRecipeDraft(userId);
}

export const dropRecipeDraft = (userId: string): Promise<unknown> => kv.delete(PREFIX + userId);

/** Signing out leaves nothing of the account on the phone. */
export async function clearRecipeDrafts(): Promise<void> {
  for (const k of await kv.keys(PREFIX)) await kv.delete(k);
}
