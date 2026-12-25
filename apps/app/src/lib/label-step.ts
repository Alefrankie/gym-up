/** Space each bar gives to the next one, and the least air between two labels, in px. */
const GAP = 8;

/**
 * Every how many bars a label fits without touching the next one. `values` are written at 0.75rem above the bars and
 * `dates` at 0.6875rem below them; `rem` follows the text size the person chose. 1 while the width is not known.
 */
export function labelStep(width: number, values: string[], dates: string[], rem = rootFontSize()): number {
  if (width <= 0 || values.length < 2) return 1;
  const longest = (texts: string[]) => Math.max(0, ...texts.map((x) => x.length));
  const needed = Math.max(longest(values) * 0.6 * 0.75, longest(dates) * 0.52 * 0.6875) * rem + 4;
  const slot = (width + GAP) / values.length;
  return Math.max(1, Math.ceil(needed / slot));
}

const rootFontSize = () => (typeof document === 'undefined' ? 16 : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
