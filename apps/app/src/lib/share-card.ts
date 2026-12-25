import { HALF, REGIONS } from '#lib/components/MuscleFigure.svelte';
import { halfYear } from '#lib/year-recap';

/** A finished workout as a picture to share (1080 × 1350): only what its summary already shows, never whose it is. */
export interface ShareCard {
  /** "Entrenamiento completado" */
  label: string;
  name: string;
  date: string;
  /** What the session added up to: its kilos, its reps or its time. */
  total: { label: string; value: string; unit: string };
  stats: { label: string; value: string }[];
  /** Muscle and its share of the session, 0–100. */
  muscles: { muscle: string; pct: number }[];
  exercises: { name: string; detail: string }[];
}

const W = 1080;
const H = 1350;
const M = 80;
const LIST = 5;

/** Splits a text into at most `max` lines that fit; the last one ends in "…" when the rest does not. */
export function fitLines(text: string, max: number, fits: (line: string) => boolean): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  while (words.length && lines.length < max) {
    let line = words.shift()!;
    while (words.length && fits(`${line} ${words[0]}`)) line += ` ${words.shift()}`;
    lines.push(line);
  }
  const last = lines.length - 1;
  if (last < 0) return lines;
  let cut = words.length > 0;
  let line = lines[last]!;
  while (line.length > 1 && !fits(cut ? `${line}…` : line)) {
    line = line.slice(0, -1).trimEnd();
    cut = true;
  }
  lines[last] = cut ? `${line}…` : line;
  return lines;
}

/** The exercises the card has room for; the ones left out are only counted ("+3"). */
export function fitExercises<T>(all: T[], max = LIST): { shown: T[]; more: number } {
  return all.length <= max ? { shown: all, more: 0 } : { shown: all.slice(0, max - 1), more: all.length - max + 1 };
}

/** An empty card: its colours, the mark of the app and `corner` at the top right, and what is needed to write on it. */
async function newCard(corner: string) {
  const css = getComputedStyle(document.documentElement);
  const color = (name: string) => css.getPropertyValue(name).trim();
  const c = {
    bg: color('--bg'), surface: color('--surface-hi'), text: color('--text'), muted: color('--muted'), ember: color('--ember'),
    accent: color('--accent'), hi: color('--accent-hi'), deep: color('--accent-deep'), ink: color('--accent-ink'),
  };
  const family = color('--font-body');
  await Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 40px ${family}`)));

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const font = (weight: number, size: number) => (g.font = `${weight} ${size}px ${family}`);
  const text = (s: string, x: number, y: number, fill: string, align: CanvasTextAlign = 'left') => {
    g.fillStyle = fill;
    g.textAlign = align;
    g.fillText(s, x, y);
  };
  const fits = (width: number) => (s: string) => g.measureText(s).width <= width;

  g.fillStyle = c.bg;
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W, 0, 0, W, 0, 1100);
  glow.addColorStop(0, c.accent);
  glow.addColorStop(1, 'transparent');
  g.globalAlpha = 0.3;
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 1;

  // The mark and name of the app, and the day.
  g.fillStyle = c.accent;
  g.beginPath();
  g.roundRect(M, 72, 76, 76, 20);
  g.fill();
  g.save();
  g.translate(M + 8, 80);
  g.scale(1.25, 1.25);
  g.strokeStyle = c.ink;
  g.lineWidth = 4;
  g.lineCap = g.lineJoin = 'round';
  g.stroke(new Path2D('M6 26v-8M11 29V15M37 29V15M42 26v-8M11 22h26M24 40V28M19 33l5-5 5 5'));
  g.restore();
  font(700, 40);
  text('GYM', M + 98, 124, c.text);
  const gym = g.measureText('GYM ').width;
  text('UP', M + 98 + gym, 124, c.accent);
  font(400, 32);
  text(corner, W - M, 122, c.muted, 'right');

  /** One large figure, as wide as it fits, and its unit. */
  const total = (value: string, unit: string, y: number) => {
    let size = 190;
    while (size > 90 && (font(700, size), !fits(W - 2 * M - 150)(value))) size -= 10;
    text(value, M - 6, y, c.ember);
    const wide = g.measureText(value).width;
    font(600, 60);
    text(fitLines(unit, 1, fits(W - 2 * M - wide - 14))[0] ?? '', M + wide + 14, y, c.muted);
  };

  /** Figures in a row. Each figure takes the width it needs, so a long one never runs into the next. */
  const stats = (list: { label: string; value: string }[], y: number) => {
    let value = 52;
    const widths = () =>
      list.map((s) => {
        font(400, 28);
        const label = g.measureText(s.label).width;
        font(600, value);
        return Math.max(label, g.measureText(s.value).width);
      });
    let cols = widths();
    const spare = () => W - 2 * M - cols.reduce((n, w) => n + w, 0);
    while (value > 34 && spare() < 36 * (cols.length - 1)) {
      value -= 2;
      cols = widths();
    }
    const between = Math.min(72, spare() / Math.max(cols.length - 1, 1));
    let left = M;
    list.forEach((s, i) => {
      font(400, 28);
      text(s.label, left, y, c.muted);
      font(600, value);
      text(s.value, left, y + 58, c.text);
      left += cols[i]! + between;
    });
  };

  const png = () => new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('no picture'))), 'image/png'));
  return { g, c, font, text, fits, total, stats, png };
}

export async function drawShareCard(card: ShareCard): Promise<Blob> {
  const { g, c, font, text, fits, total, stats, png } = await newCard(card.date);

  // What was trained.
  font(700, 92);
  const title = fitLines(card.name, 2, fits(W - 2 * M));
  let y = title.length > 1 ? 232 : 270;
  font(600, 30);
  text(card.label.toLocaleUpperCase(), M, y, c.hi);
  y += 96;
  font(700, 92);
  for (const line of title) {
    text(line, M, y, c.text);
    y += 94;
  }

  // What it added up to.
  font(400, 34);
  text(card.total.label, M, 512, c.muted);
  total(card.total.value, card.total.unit, 672);
  stats(card.stats, 758);
  g.fillStyle = c.surface;
  g.fillRect(M, 862, W - 2 * M, 2);

  // The muscles, front and back, and the exercises beside them.
  const share = new Map(card.muscles.map((m) => [m.muscle, m.pct]));
  const figure = REGIONS.some((r) => share.has(r.muscle));
  if (figure) drawFigures(g, share, c, M - 24, 900, 1.96);
  const x = figure ? 520 : M;
  const width = W - M - x;
  const { shown, more } = fitExercises(card.exercises);
  shown.forEach((e, i) => {
    const top = 926 + i * 84;
    font(600, 34);
    text(fitLines(e.name, 1, fits(width))[0] ?? '', x, top, c.text);
    font(400, 28);
    text(fitLines(e.detail, 1, fits(width))[0] ?? '', x, top + 35, c.muted);
  });
  if (more) {
    font(600, 34);
    text(`+${more}`, x, 938 + shown.length * 84, c.hi);
  }

  return png();
}

/** A year of training as a picture: how much, when, and every day of it. */
export interface YearCard {
  label: string;
  year: string;
  total: { value: string; unit: string };
  stats: { label: string; value: string }[];
  /** Trained days, YYYY-MM-DD. */
  days: string[];
  /** Short names, January first. */
  months: string[];
}

export async function drawYearCard(card: YearCard): Promise<Blob> {
  const { g, c, font, text, total, stats, png } = await newCard('');
  font(600, 30);
  text(card.label.toLocaleUpperCase(), M, 246, c.hi);
  font(700, 120);
  text(card.year, M - 4, 362, c.text);
  total(card.total.value, card.total.unit, 588);
  stats(card.stats, 676);
  g.fillStyle = c.surface;
  g.fillRect(M, 780, W - 2 * M, 2);

  // January to June above, July to December below.
  const trained = new Set(card.days);
  const halves = [halfYear(card.year, 0), halfYear(card.year, 1)];
  const wide = (W - 2 * M + 6) / Math.max(...halves.map((h) => h.length));
  halves.forEach((columns, half) => {
    const top = 862 + half * 246;
    font(400, 26);
    let month = '';
    columns.forEach((week, i) => {
      const x = M + i * wide;
      const first = week.find(Boolean)!.slice(5, 7);
      if (first !== month) text(card.months[Number(first) - 1] ?? '', x, top - 16, c.muted);
      month = first;
      week.forEach((day, d) => {
        if (!day) return;
        g.fillStyle = trained.has(day) ? c.accent : c.surface;
        g.beginPath();
        g.roundRect(x, top + d * 27, wide - 6, 21, 6);
        g.fill();
      });
    });
  });
  return png();
}

function drawFigures(g: CanvasRenderingContext2D, share: Map<string, number>, c: { accent: string; hi: string; deep: string }, x: number, y: number, scale: number) {
  (['front', 'back'] as const).forEach((view, i) => {
    g.save();
    g.translate(x + i * 108 * scale, y);
    g.scale(scale, scale);
    const skin = g.createLinearGradient(0, 0, 0, 200);
    skin.addColorStop(0, '#3d342e');
    skin.addColorStop(1, '#241f1c');
    /** The left half and, mirrored, the right one. */
    const both = (d: string, mirror = true) => {
      const path = new Path2D(d);
      g.fill(path);
      if (!mirror) return;
      g.save();
      g.translate(100, 0);
      g.scale(-1, 1);
      g.fill(path);
      g.restore();
    };
    g.fillStyle = skin;
    g.beginPath();
    g.ellipse(50, 13, 8, 9.5, 0, 0, Math.PI * 2);
    g.fill();
    both(HALF);
    // The two halves meet in the middle: a thin line of the same skin hides the seam.
    g.fillRect(49.7, 24, 0.6, 84);
    for (const r of REGIONS) {
      const pct = r.view === view ? share.get(r.muscle) : undefined;
      if (!pct) continue;
      const main = pct >= 50;
      g.fillStyle = main ? c.accent : c.deep;
      g.globalAlpha = main ? 1 : 0.6;
      g.shadowColor = c.accent;
      g.shadowBlur = main ? 26 : 0;
      both(r.d, r.mirror);
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    }
    g.restore();
  });
}
