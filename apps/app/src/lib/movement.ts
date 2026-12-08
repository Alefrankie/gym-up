/**
 * Animated movement figures (DR-0041): an organic figure that performs the exercise.
 *
 * Each pattern is two keyframes. Side-view patterns hold joint angles: absolute directions in degrees, 0 up, 90 right
 * (the figure faces right), 180 down. Coordinates live in a 200 x 200 box with y pointing down. Forward kinematics,
 * or two-bone IK when both feet stay planted, turn a pose into joint positions, and `scene` turns joints into shapes
 * the component draws. Movements in the frontal plane (lateral raise) use a front view with mirrored arms.
 *
 * Exercises without a pattern keep the muscle bust (`MuscleFigure`).
 */

export type Implement = 'barbell' | 'dumbbell' | 'cable_bar' | 'rope';
export type PatternId =
  | 'squat'
  | 'horizontal_press'
  | 'one_arm_row'
  | 'curl'
  | 'hinge'
  | 'lunge'
  | 'vertical_press'
  | 'vertical_pull'
  | 'lateral_raise'
  | 'triceps_pushdown';

type P = [number, number];
type Arm = { ua: number; fa: number };
type SidePose = {
  /**
   * `feet`: ankle fixed, leg angles point up the chain. `hip`: hip fixed, leg angles point down the chain.
   * `ik`: hip at `at`, each foot planted at `legs`, knees solved.
   */
  anchor: 'feet' | 'hip' | 'ik';
  at: P;
  sh?: number;
  th?: number;
  legs?: { near: P; far: P };
  torso: number;
  near: Arm;
  /** Far arm when it differs from the near one (unilateral work). */
  far?: Arm;
  /** Far leg when it differs, always hip -> knee -> ankle. */
  farLeg?: { th: number; sh: number };
};
/** Front view: angles of the figure's left arm (drawn on the right); the other arm mirrors it. */
type FrontPose = Arm;
type Hot = { seg: 'torso' | 'thigh' | 'ua'; a: number; b: number; side: 1 | -1; off: number; w: number };
type Rect = [number, number, number, number];

type Common = {
  ground: number;
  /** First phase lifts (rows, curls, presses) instead of lowering (squats, hinges). */
  liftFirst?: boolean;
  /** Visible part of the 200 x 200 scene. */
  box: Rect;
  /** Tighter frame for small thumbnails. */
  thumb: Rect;
};
type SidePattern = Common & {
  view?: 'side';
  /** Arm angles relative to the torso (hands stay on a bar that moves with the back). */
  armRel?: boolean;
  bench?: Rect;
  /** Seat, pads and posts: [x, y, w, h, kind]. */
  props?: [number, number, number, number, 'pad' | 'post'][];
  /** Fixed top pulley for cable movements. */
  pulley?: P;
  /** Far foot direction (a back foot on its toes). */
  farToe?: P;
  /** Start pose and the end of the first phase. The worked muscle glows most at B. */
  A: SidePose;
  B: SidePose;
  hot: Hot[];
};
type FrontPattern = Common & { view: 'front'; A: FrontPose; B: FrontPose };
type Pattern = SidePattern | FrontPattern;

const L = { torso: 52, ua: 28, fa: 26, th: 38, sh: 36, neck: 15 };
/** The side view reads thin next to the bust, so every limb is drawn wider. */
const W = 1.3;

/**
 * Rep tempo, the one loop period of this figure: lower 1.3 s, hold 0.25 s, lift 1.0 s, rest 0.45 s.
 * Every pattern moves at this pace.
 */
export const TEMPO = { lower: 1.3, hold: 0.25, lift: 1.0, rest: 0.45 } as const;

export const PATTERNS: Record<PatternId, Pattern> = {
  squat: {
    ground: 185,
    armRel: true,
    A: { anchor: 'feet', at: [96, 178], sh: 4, th: -4, torso: -4, near: { ua: 200, fa: -10 } },
    B: { anchor: 'feet', at: [96, 178], sh: 34, th: -80, torso: 30, near: { ua: 200, fa: -10 } },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [20, 15, 175, 175],
    thumb: [40, 20, 150, 165],
  },
  horizontal_press: {
    ground: 173,
    bench: [44, 136, 106, 9],
    A: { anchor: 'hip', at: [126, 124], th: 100, sh: 178, torso: -90, near: { ua: 0, fa: 0 } },
    B: { anchor: 'hip', at: [126, 124], th: 100, sh: 178, torso: -90, near: { ua: 140, fa: -12 } },
    hot: [{ seg: 'torso', a: 0.58, b: 0.95, side: 1, off: 6, w: 12 }],
    box: [20, 30, 170, 170],
    thumb: [30, 40, 150, 150],
  },
  one_arm_row: {
    ground: 181,
    bench: [30, 146, 120, 9],
    liftFirst: true,
    A: {
      anchor: 'hip', at: [78, 101], th: 176, sh: 182, torso: 80,
      near: { ua: 180, fa: 180 }, far: { ua: 176, fa: 184 }, farLeg: { th: 182, sh: 270 },
    },
    B: {
      anchor: 'hip', at: [78, 101], th: 176, sh: 182, torso: 80,
      near: { ua: 262, fa: 184 }, far: { ua: 176, fa: 184 }, farLeg: { th: 182, sh: 270 },
    },
    hot: [
      { seg: 'torso', a: 0.3, b: 0.88, side: -1, off: 5, w: 12 },
      { seg: 'ua', a: 0.2, b: 0.85, side: 1, off: 1.5, w: 6 },
    ],
    box: [10, 25, 175, 175],
    thumb: [15, 35, 165, 165],
  },
  curl: {
    ground: 185,
    liftFirst: true,
    A: { anchor: 'feet', at: [100, 178], sh: 0, th: 0, torso: 0, near: { ua: 182, fa: 180 } },
    B: { anchor: 'feet', at: [100, 178], sh: 0, th: 0, torso: 0, near: { ua: 172, fa: 28 } },
    hot: [{ seg: 'ua', a: 0.15, b: 0.9, side: -1, off: 1.8, w: 7 }],
    box: [20, 10, 175, 175],
    thumb: [40, 15, 145, 145],
  },
  hinge: {
    ground: 185,
    A: { anchor: 'feet', at: [100, 178], sh: 2, th: -2, torso: 2, near: { ua: 180, fa: 180 } },
    B: { anchor: 'feet', at: [100, 178], sh: 8, th: -35, torso: 68, near: { ua: 180, fa: 180 } },
    hot: [
      { seg: 'thigh', a: 0.1, b: 0.85, side: 1, off: 2.2, w: 10 },
      { seg: 'torso', a: -0.06, b: 0.2, side: -1, off: 5.5, w: 12 },
    ],
    box: [10, 10, 180, 180],
    thumb: [30, 45, 150, 150],
  },
  lunge: {
    ground: 185,
    farToe: [10, 7],
    A: { anchor: 'ik', at: [96, 110], legs: { near: [124, 178], far: [64, 172] }, torso: 0, near: { ua: 182, fa: 180 } },
    B: { anchor: 'ik', at: [92, 140], legs: { near: [124, 178], far: [64, 172] }, torso: -2, near: { ua: 182, fa: 180 } },
    hot: [
      { seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 },
      { seg: 'torso', a: -0.06, b: 0.16, side: -1, off: 5.5, w: 11 },
    ],
    box: [10, 15, 180, 180],
    thumb: [25, 40, 150, 150],
  },
  vertical_press: {
    ground: 197,
    liftFirst: true,
    A: { anchor: 'feet', at: [100, 190], sh: 0, th: 0, torso: 0, near: { ua: 160, fa: -6 } },
    B: { anchor: 'feet', at: [100, 190], sh: 0, th: 0, torso: 0, near: { ua: 2, fa: 0 } },
    hot: [{ seg: 'ua', a: -0.08, b: 0.34, side: -1, off: 1, w: 9 }],
    box: [5, -12, 205, 205],
    thumb: [20, -10, 200, 200],
  },
  vertical_pull: {
    ground: 176,
    pulley: [82, 4],
    liftFirst: true,
    props: [
      [62, 141, 50, 8, 'pad'],
      [84, 149, 6, 27, 'post'],
      [113, 112, 20, 8, 'pad'],
      [120, 104, 6, 8, 'post'],
    ],
    A: { anchor: 'hip', at: [88, 132], th: 92, sh: 182, torso: -12, near: { ua: 4, fa: 2 } },
    B: { anchor: 'hip', at: [88, 132], th: 92, sh: 182, torso: -12, near: { ua: 190, fa: 30 } },
    hot: [{ seg: 'torso', a: 0.35, b: 0.85, side: -1, off: 5, w: 12 }],
    box: [10, 0, 180, 180],
    thumb: [30, 20, 160, 160],
  },
  triceps_pushdown: {
    ground: 185,
    pulley: [134, 4],
    liftFirst: true,
    A: { anchor: 'feet', at: [96, 178], sh: 3, th: -3, torso: 10, near: { ua: 172, fa: 40 } },
    B: { anchor: 'feet', at: [96, 178], sh: 3, th: -3, torso: 10, near: { ua: 172, fa: 182 } },
    hot: [{ seg: 'ua', a: 0.12, b: 0.88, side: 1, off: 1.8, w: 7 }],
    box: [10, 0, 190, 190],
    thumb: [30, 20, 170, 170],
  },
  lateral_raise: {
    view: 'front',
    ground: 185,
    liftFirst: true,
    A: { ua: 172, fa: 176 },
    B: { ua: 95, fa: 92 },
    box: [5, 5, 190, 190],
    thumb: [5, 15, 190, 190],
  },
};

export type Movement = { pattern: PatternId; implement: Implement };

/** Catalog name (the English key in `exercise-names.ts`) -> movement. Only exercises the pattern shows faithfully. */
const MOVEMENTS: Record<string, Movement> = {};
const map = (pattern: PatternId, implement: Implement, names: string[]) => {
  for (const n of names) MOVEMENTS[n] = { pattern, implement };
};
map('squat', 'barbell', ['Squat', 'Smith Machine Squat', 'Box Squat']);
map('horizontal_press', 'barbell', [
  'Bench Press',
  'Close Grip Bench Press',
  'Wide Grip Bench Press',
  'Smith Machine Bench Press',
  'Smith Machine Close Grip Bench Press',
]);
map('horizontal_press', 'dumbbell', ['Dumbbell Bench Press']);
map('one_arm_row', 'dumbbell', ['Dumbbell Row']);
map('curl', 'dumbbell', ['Bicep Curl', 'Hammer Curl', 'Alternating Dumbbell Curl', 'Reverse Dumbbell Curl', 'Zottman Curl']);
map('curl', 'barbell', ['Barbell Bicep Curl', 'EZ Bar Curl', 'Reverse Barbell Curl', 'Close Grip Barbell Curl', 'Wide Grip Barbell Curl']);
map('hinge', 'barbell', ['Romanian Deadlift', 'Stiff Leg Deadlift', 'Smith Machine Romanian Deadlift', 'Deadlift', 'Deficit Deadlift']);
map('hinge', 'dumbbell', ['Dumbbell Romanian Deadlift']);
map('lunge', 'dumbbell', ['Lunges', 'Walking Lunge', 'Reverse Lunge', 'Split Squat']);
map('vertical_press', 'barbell', ['Overhead Press', 'Push Press']);
map('vertical_press', 'dumbbell', ['Dumbbell Shoulder Press']);
map('vertical_pull', 'cable_bar', ['Lat Pulldown', 'Wide Grip Lat Pulldown', 'Close Grip Lat Pulldown', 'Reverse Grip Lat Pulldown']);
map('triceps_pushdown', 'rope', ['Rope Tricep Pushdown']);
map('triceps_pushdown', 'cable_bar', ['Tricep Pulldown', 'Reverse Grip Tricep Pushdown', 'V-Bar Pushdown']);
map('lateral_raise', 'dumbbell', ['Lateral Raises']);

/** Every mapped catalog name, for tests. */
export const MAPPED_NAMES = Object.keys(MOVEMENTS);

export function movementFor(name: string | undefined | null): Movement | null {
  return (name && MOVEMENTS[name]) || null;
}

// ---- kinematics ----

const rad = (a: number) => (a * Math.PI) / 180;
const v = (a: number, l: number): P => [Math.sin(rad(a)) * l, -Math.cos(rad(a)) * l];
const add = (p: P, d: P): P => [p[0] + d[0], p[1] + d[1]];

function lerp<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number') return (a + ((b as number) - a) * t) as T;
  if (Array.isArray(a)) return a.map((x, i) => lerp(x, (b as unknown[])[i], t)) as T;
  if (a && typeof a === 'object') {
    const o: Record<string, unknown> = {};
    for (const k of Object.keys(a)) o[k] = lerp((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], t);
    return o as T;
  }
  return a;
}

/** Two-bone IK: knee on the forward side (larger x); out of reach, the ankle stays on the hip -> target line. */
export function ik(hip: P, target: P): { knee: P; ankle: P } {
  const a = L.th,
    b = L.sh;
  const dx = target[0] - hip[0],
    dy = target[1] - hip[1],
    d = Math.hypot(dx, dy) || 1;
  const dc = Math.min(d, a + b - 0.01);
  const th = Math.acos(Math.max(-1, Math.min(1, (a * a + dc * dc - b * b) / (2 * a * dc))));
  const ux = dx / d,
    uy = dy / d;
  const rot = (s: number): P => [hip[0] + a * (ux * Math.cos(s) - uy * Math.sin(s)), hip[1] + a * (ux * Math.sin(s) + uy * Math.cos(s))];
  const k1 = rot(th),
    k2 = rot(-th);
  const knee = k1[0] > k2[0] ? k1 : k2;
  const kx = target[0] - knee[0],
    ky = target[1] - knee[1],
    kd = Math.hypot(kx, ky) || 1;
  return { knee, ankle: [knee[0] + (kx / kd) * b, knee[1] + (ky / kd) * b] };
}

export type Joints = ReturnType<typeof solve>;

export function solve(p: SidePose, pat: SidePattern) {
  const farOff: P = [-3, -2];
  let ankle: P, knee: P, hip: P;
  let farLeg: { hip: P; knee: P; ankle: P } | null = null;
  if (p.anchor === 'feet') {
    ankle = p.at;
    knee = add(ankle, v(p.sh ?? 0, L.sh));
    hip = add(knee, v(p.th ?? 0, L.th));
  } else if (p.anchor === 'ik' && p.legs) {
    hip = p.at;
    ({ knee, ankle } = ik(hip, p.legs.near));
    const fl = ik(hip, p.legs.far);
    farLeg = { hip: add(hip, farOff), knee: add(fl.knee, farOff), ankle: add(fl.ankle, farOff) };
  } else {
    hip = p.at;
    knee = add(hip, v(p.th ?? 180, L.th));
    ankle = add(knee, v(p.sh ?? 180, L.sh));
  }
  const shoulder = add(hip, v(p.torso, L.torso));
  const head = add(shoulder, v(p.torso, L.neck));
  const arm = (ang: Arm, off: P) => {
    const ua = pat.armRel ? p.torso + ang.ua : ang.ua;
    const fa = pat.armRel ? p.torso + ang.fa : ang.fa;
    const s = add(shoulder, off);
    const elbow = add(s, v(ua, L.ua));
    return { shoulder: s, elbow, hand: add(elbow, v(fa, L.fa)) };
  };
  if (!farLeg) {
    if (p.farLeg) {
      const k = add(hip, v(p.farLeg.th, L.th));
      farLeg = { hip, knee: k, ankle: add(k, v(p.farLeg.sh, L.sh)) };
    } else {
      farLeg = { hip: add(hip, farOff), knee: add(knee, farOff), ankle: add(ankle, farOff) };
    }
  }
  return { ankle, knee, hip, shoulder, head, torso: p.torso, near: arm(p.near, [0, 0]), far: arm(p.far ?? p.near, farOff), farLeg };
}

// ---- scene ----

export type Paint = 'skin' | 'far' | 'hot' | 'halo' | 'plate' | 'iron' | 'ironDim' | 'bench';
export type Shape =
  | { k: 'path'; d: string; paint: Paint }
  | { k: 'circle'; cx: number; cy: number; r: number; paint: Paint; stroke?: Paint; sw?: number; hollow?: boolean }
  | { k: 'ellipse'; cx: number; cy: number; rx: number; ry: number; rot: number; paint: Paint }
  | { k: 'rect'; x: number; y: number; w: number; h: number; rx: number; paint: Paint; stroke?: Paint; sw?: number }
  | { k: 'line'; x1: number; y1: number; x2: number; y2: number; paint: Paint; sw: number }
  | { k: 'floor'; y: number }
  /** Following shapes are blurred: the glow behind the worked muscle. */
  | { k: 'glow'; shapes: Shape[]; opacity: number };

const f = (n: number) => Math.round(n * 100) / 100;

/** Tapered limb with a soft belly: two end discs joined by curved sides. */
function limb(p1: P, p2: P, r1: number, r2: number, paint: Paint, belly = 1.18): Shape[] {
  r1 *= W;
  r2 *= W;
  const dx = p2[0] - p1[0],
    dy = p2[1] - p1[1],
    d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d,
    ny = dx / d;
  const m: P = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2],
    rm = ((r1 + r2) / 2) * belly * 1.15;
  const dPath =
    `M${f(p1[0] + nx * r1)} ${f(p1[1] + ny * r1)} Q${f(m[0] + nx * rm)} ${f(m[1] + ny * rm)} ${f(p2[0] + nx * r2)} ${f(p2[1] + ny * r2)} ` +
    `L${f(p2[0] - nx * r2)} ${f(p2[1] - ny * r2)} Q${f(m[0] - nx * rm)} ${f(m[1] - ny * rm)} ${f(p1[0] - nx * r1)} ${f(p1[1] - ny * r1)} Z`;
  return [
    { k: 'path', d: dPath, paint },
    { k: 'circle', cx: f(p1[0]), cy: f(p1[1]), r: f(r1), paint },
    { k: 'circle', cx: f(p2[0]), cy: f(p2[1]), r: f(r2), paint },
  ];
}

function hotShape(j: Joints, h: Hot, paint: Paint): Shape[] {
  const [p1, p2] = h.seg === 'torso' ? [j.hip, j.shoulder] : h.seg === 'thigh' ? [j.hip, j.knee] : [j.near.shoulder, j.near.elbow];
  const dx = p2[0] - p1[0],
    dy = p2[1] - p1[1],
    d = Math.hypot(dx, dy) || 1;
  const n: P = [(-dy / d) * h.side * h.off, (dx / d) * h.side * h.off];
  const a = add([p1[0] + dx * h.a, p1[1] + dy * h.a], n);
  const b = add([p1[0] + dx * h.b, p1[1] + dy * h.b], n);
  return limb(a, b, h.w / 2.4, h.w / 2.6, paint, 1.35);
}

function implementShapes(kind: Implement, [x, y]: P, pulley?: P): Shape[] {
  if (kind === 'barbell') {
    return [
      { k: 'circle', cx: f(x), cy: f(y), r: 15, paint: 'plate', stroke: 'iron', sw: 1.6 },
      { k: 'circle', cx: f(x), cy: f(y), r: 9, paint: 'plate', stroke: 'iron', sw: 0.8, hollow: true },
      { k: 'circle', cx: f(x), cy: f(y), r: 2.6, paint: 'iron' },
    ];
  }
  if (kind === 'cable_bar' || kind === 'rope') {
    const [px, py] = pulley ?? [x, 4];
    const cable: Shape[] = [
      { k: 'line', x1: f(x), y1: f(y), x2: px, y2: py, paint: 'iron', sw: 1.2 },
      { k: 'circle', cx: px, cy: py, r: 4.5, paint: 'plate', stroke: 'iron', sw: 1.3 },
    ];
    const grip: Shape =
      kind === 'cable_bar'
        ? { k: 'rect', x: f(x - 9), y: f(y - 2.2), w: 18, h: 4.4, rx: 2.2, paint: 'iron' }
        : { k: 'rect', x: f(x - 2.5), y: f(y - 2), w: 5, h: 11, rx: 2.5, paint: 'iron' };
    return [...cable, grip];
  }
  return [
    { k: 'rect', x: f(x - 10), y: f(y - 4.5), w: 20, h: 9, rx: 3, paint: 'plate', stroke: 'iron', sw: 1.3 },
    { k: 'rect', x: f(x - 3), y: f(y - 2), w: 6, h: 4, rx: 1, paint: 'iron' },
  ];
}

const glowLayer = (t: number, make: (paint: Paint) => Shape[]): Shape[] => [
  { k: 'glow', opacity: f(0.25 + 0.5 * t), shapes: make('halo') },
  ...make('hot'),
];

function sideScene(pat: SidePattern, implement: Implement, t: number): Shape[] {
  const j = solve(lerp(pat.A, pat.B, t), pat);
  const s: Shape[] = [{ k: 'floor', y: pat.ground }];
  // Far side, behind the bench.
  s.push(...limb(j.farLeg.hip, j.farLeg.knee, 8.5, 6.2, 'far'), ...limb(j.farLeg.knee, j.farLeg.ankle, 5.8, 4.2, 'far'));
  s.push(...limb(j.farLeg.ankle, add(j.farLeg.ankle, pat.farToe ?? [12, 2.5]), 4.2, 2.8, 'far', 1));
  s.push(...limb(j.far.shoulder, j.far.elbow, 6, 4.3, 'far'), ...limb(j.far.elbow, j.far.hand, 4.3, 3.2, 'far'));
  if (pat.bench) {
    const [bx, by, bw, bh] = pat.bench;
    const legH = pat.ground - by - bh;
    s.push(
      { k: 'rect', x: bx + 8, y: by + bh, w: 5, h: legH, rx: 0, paint: 'ironDim' },
      { k: 'rect', x: bx + bw - 13, y: by + bh, w: 5, h: legH, rx: 0, paint: 'ironDim' },
      { k: 'rect', x: bx, y: by, w: bw, h: bh, rx: 3, paint: 'bench' },
    );
  }
  for (const [x, y, w, h, kind] of pat.props ?? []) {
    s.push({ k: 'rect', x, y, w, h, rx: kind === 'pad' ? 3 : 0, paint: kind === 'pad' ? 'bench' : 'ironDim' });
  }
  // Body.
  const back = v(j.torso - 90, 4.5);
  s.push({ k: 'circle', cx: f(j.hip[0] + back[0]), cy: f(j.hip[1] + back[1]), r: f(10.5 * W), paint: 'skin' });
  s.push(...limb(j.hip, j.shoulder, 11, 12, 'skin', 1.08));
  s.push(...limb(j.shoulder, add(j.shoulder, v(j.torso, 9)), 4.6, 4, 'skin', 1));
  s.push({ k: 'ellipse', cx: f(j.head[0]), cy: f(j.head[1]), rx: 9.6, ry: 10.6, rot: f(j.torso), paint: 'skin' });
  s.push(...limb(j.hip, j.knee, 9.5, 6.5, 'skin'), ...limb(j.knee, j.ankle, 6.2, 4.4, 'skin', 1.25));
  s.push(...limb(j.ankle, add(j.ankle, [12, 2.5]), 4.4, 3, 'skin', 1));
  // Worked muscle: soft glow behind, then the shape; the glow rises with contraction.
  // Trunk and leg muscles go under the near arm, arm muscles on it.
  const trunk = pat.hot.filter((h) => h.seg !== 'ua');
  const arms = pat.hot.filter((h) => h.seg === 'ua');
  if (trunk.length) s.push(...glowLayer(t, (paint) => trunk.flatMap((h) => hotShape(j, h, paint))));
  s.push(...limb(j.near.shoulder, j.near.elbow, 6.6, 4.6, 'skin'), ...limb(j.near.elbow, j.near.hand, 4.6, 3.4, 'skin', 1.12));
  if (arms.length) s.push(...glowLayer(t, (paint) => arms.flatMap((h) => hotShape(j, h, paint))));
  s.push(...implementShapes(implement, j.near.hand, pat.pulley));
  s.push({ k: 'circle', cx: f(j.near.hand[0]), cy: f(j.near.hand[1]), r: f(3.6 * W), paint: 'skin' });
  return s;
}

/** Front view: symmetric figure centred on x = 100, arms mirrored. Side delts are the worked muscle. */
function frontScene(pat: FrontPattern, implement: Implement, t: number): Shape[] {
  const pose = lerp(pat.A, pat.B, t);
  const cx = 100;
  const id = (p: P): P => p;
  const mirror = (p: P): P => [2 * cx - p[0], p[1]];
  const sides = [id, mirror];
  const s: Shape[] = [{ k: 'floor', y: pat.ground }];
  const hipR: P = [cx + 9, 106],
    kneeR: P = [cx + 10.5, 142],
    ankleR: P = [cx + 11, 178];
  for (const m of sides) {
    s.push(...limb(m(hipR), m(kneeR), 9.5, 6.5, 'skin'), ...limb(m(kneeR), m(ankleR), 6.2, 4.4, 'skin', 1.25));
    s.push(...limb(m(ankleR), m([ankleR[0] + 5, ankleR[1] + 3]), 4.4, 3.4, 'skin', 1));
  }
  s.push({ k: 'ellipse', cx, cy: 104, rx: f(12.5 * W), ry: f(9 * W), rot: 0, paint: 'skin' });
  s.push(...limb([cx, 100], [cx, 66], 10.5, 13, 'skin', 1));
  const shR: P = [cx + 21, 61];
  s.push(...limb(shR, mirror(shR), 7.5, 7.5, 'skin', 1));
  s.push(...limb([cx, 56], [cx, 44], 5, 4.4, 'skin', 1));
  s.push({ k: 'ellipse', cx, cy: 34, rx: 9.6, ry: 10.6, rot: 0, paint: 'skin' });
  const elbowR = add(shR, v(pose.ua, L.ua)),
    handR = add(elbowR, v(pose.fa, L.fa));
  for (const m of sides) s.push(...limb(m(shR), m(elbowR), 6.6, 4.6, 'skin'), ...limb(m(elbowR), m(handR), 4.6, 3.4, 'skin', 1.12));
  s.push(...glowLayer(t, (paint) => sides.flatMap((m) => limb(m(add(shR, v(pose.ua, 1))), m(add(shR, v(pose.ua, 11))), 4.8, 3.6, paint, 1.3))));
  for (const m of sides) {
    const h = m(handR);
    s.push(...implementShapes(implement, h), { k: 'circle', cx: f(h[0]), cy: f(h[1]), r: f(3.6 * W), paint: 'skin' });
  }
  return s;
}

/** Shapes for a pattern at progress `t` (0 = pose A, 1 = pose B), back to front. */
export function scene(id: PatternId, implement: Implement, t: number): Shape[] {
  const pat = PATTERNS[id];
  return pat.view === 'front' ? frontScene(pat, implement, t) : sideScene(pat, implement, t);
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Progress toward pose B at `sec` seconds into the loop. */
export function progressAt(id: PatternId, sec: number): number {
  const lift = PATTERNS[id].liftFirst;
  const go = lift ? TEMPO.lift : TEMPO.lower;
  const back = lift ? TEMPO.lower : TEMPO.lift;
  const total = go + TEMPO.hold + back + TEMPO.rest;
  let t = ((sec % total) + total) % total;
  if (t < go) return easeInOut(t / go);
  t -= go;
  if (t < TEMPO.hold) return 1;
  t -= TEMPO.hold;
  if (t < back) return 1 - easeInOut(t / back);
  return 0;
}
