/** Accent colour themes (DR-0037). The choice lives on this device; app.html applies it before first paint. */
export const ACCENTS = [
  { value: 'fire', swatch: '#ff6a2b' },
  { value: 'blue', swatch: '#3d8bff' },
  { value: 'lime', swatch: '#a3e635' },
  { value: 'violet', swatch: '#9b6bff' },
] as const;

export type Accent = (typeof ACCENTS)[number]['value'];

const KEY = 'gymup.accent';

export function currentAccent(): Accent {
  try {
    const saved = localStorage.getItem(KEY);
    return ACCENTS.some((a) => a.value === saved) ? (saved as Accent) : 'fire';
  } catch {
    return 'fire';
  }
}

export function applyAccent(accent: Accent) {
  if (accent === 'fire') delete document.documentElement.dataset.accent;
  else document.documentElement.dataset.accent = accent;
  try {
    localStorage.setItem(KEY, accent);
  } catch {
    /* private mode: the choice lasts for this session only */
  }
}
