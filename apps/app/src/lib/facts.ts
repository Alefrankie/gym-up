export type Fact = string | null | undefined | false;

/** A short fact never breaks inside ("6" / "ejercicios"). */
export const unbroken = (fact: string): string => (fact.length <= 16 ? fact.replaceAll(' ', '\u00A0') : fact);

/**
 * The same as `Facts.svelte`, as plain text, for places that take no markup. Short facts in one line: "Pecho + Espalda · 6 ejercicios · ≈ 40 min". When the line does not fit it breaks after a
 * dot: never inside a short fact ("6" / "ejercicios"), and no line starts with the dot.
 */
export const facts = (...parts: Fact[]): string =>
  parts
    .filter((p): p is string => !!p)
    .map(unbroken)
    .join('\u00A0· ');
