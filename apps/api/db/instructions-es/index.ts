// Spanish how-to for the catalog-extra.ts rows that shipped without one (DR-0041 phase 2), keyed by the
// canonical English name. db/catalog.ts fills `instructions` from here only where a row has none, and
// migration 0032_extra_instructions.sql backfills the same text on databases seeded before it.
import { INSTRUCTIONS_1 } from './part-1';
import { INSTRUCTIONS_2 } from './part-2';
import { INSTRUCTIONS_3 } from './part-3';
import { INSTRUCTIONS_4 } from './part-4';

export const EXTRA_INSTRUCTIONS_ES: Readonly<Record<string, string>> = {
  ...INSTRUCTIONS_1,
  ...INSTRUCTIONS_2,
  ...INSTRUCTIONS_3,
  ...INSTRUCTIONS_4,
};
