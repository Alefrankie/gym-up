/**
 * Short facts in one line: "Pecho + Espalda · 6 ejercicios · ≈ 40 min". When the line does not fit it breaks after a
 * dot: never inside a short fact ("6" / "ejercicios"), and no line starts with the dot.
 */
export const facts = (...parts: (string | null | undefined | false)[]): string =>
  parts
    .filter((p): p is string => !!p)
    .map((p) => (p.length <= 16 ? p.replaceAll(' ', '\u00A0') : p))
    .join('\u00A0· ');
