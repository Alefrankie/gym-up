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

import { CARDIO_PATTERNS } from './movement-patterns/cardio';
import { CORE_PATTERNS } from './movement-patterns/core';
import { LOWER_PATTERNS } from './movement-patterns/lower';
import { UPPER_PATTERNS } from './movement-patterns/upper';

export type Implement = 'barbell' | 'dumbbell' | 'cable_bar' | 'rope' | 'none';
/** Patterns defined in `movement-patterns/*` (one file per body area). */
type ExtraPatternId =
  | keyof typeof UPPER_PATTERNS
  | keyof typeof CORE_PATTERNS
  | keyof typeof LOWER_PATTERNS
  | keyof typeof CARDIO_PATTERNS;
export type PatternId = CorePatternId | ExtraPatternId;
type CorePatternId =
  | 'squat'
  | 'horizontal_press'
  | 'one_arm_row'
  | 'curl'
  | 'hinge'
  | 'lunge'
  | 'vertical_press'
  | 'vertical_pull'
  | 'lateral_raise'
  | 'triceps_pushdown'
  | 'leg_press'
  | 'leg_extension'
  | 'leg_curl'
  | 'hip_thrust'
  | 'calf_raise'
  | 'push_up'
  | 'pull_up'
  | 'crunch'
  | 'bent_over_row'
  | 'seated_row'
  | 'overhead_extension'
  | 'front_raise'
  | 'dip'
  | 'incline_press'
  | 'goblet_squat'
  | 'front_squat'
  | 'air_squat'
  | 'single_leg_press'
  | 'lying_leg_curl'
  | 'glute_bridge'
  | 'barbell_glute_bridge'
  | 'decline_push_up'
  | 'seated_calf_raise';

export type P = [number, number];
type Arm = { ua: number; fa: number };
export type SidePose = {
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
  /** Where the hands are held (bar, floor, handles): the arms are solved by IK instead of `near` angles. */
  hands?: P;
  /** Ankle -> toe of the near foot; a calf raise lifts the heel by changing it. */
  toe?: P;
};
/**
 * Front view: angles of the figure's left arm (drawn on the viewer's right). The other arm mirrors it unless `left`
 * gives its own angles (in the same mirrored convention), or `hands` joins both hands on one point by IK.
 * `tilt` leans the upper body sideways around the hip (positive to the viewer's right).
 */
type FrontPose = Arm & { tilt?: number; left?: Arm; hands?: P };
type Hot = { seg: 'torso' | 'thigh' | 'shin' | 'ua'; a: number; b: number; side: 1 | -1; off: number; w: number };
/** Which way a solved joint bends when two answers exist. */
type Bend = 'forward' | 'back' | 'up' | 'down';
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
export type SidePattern = Common & {
  view?: 'side';
  /** Arm angles relative to the torso (hands stay on a bar that moves with the back). */
  armRel?: boolean;
  bench?: Rect;
  /** Seat, pads and posts: [x, y, w, h, kind]. */
  props?: [number, number, number, number, 'pad' | 'post'][];
  /** Fixed pulley for cable movements. */
  pulley?: P;
  /** Slanted pads (an incline bench back, a leg-press seat): from, to, thickness. */
  pads?: [P, P, number][];
  /** Equipment drawn at the near foot or hand besides the implement. */
  extras?: ('roller' | 'platform' | 'bars' | 'bar')[];
  /** IK bend of the knees (`ik` anchor) and of the elbows (`hands`). */
  kneeBend?: Bend;
  elbowBend?: Bend;
  /** Far foot direction (a back foot on its toes). */
  farToe?: P;
  /** Start pose and the end of the first phase. The worked muscle glows most at B. */
  A: SidePose;
  B: SidePose;
  hot: Hot[];
};
type FrontPattern = Common & {
  view: 'front';
  A: FrontPose;
  B: FrontPose;
  /** Standing (default) or seated on the floor with the knees up. */
  legs?: 'stand' | 'seated';
  /** Worked muscle: side delts (default), chest or obliques. */
  hot?: 'delts' | 'chest' | 'obliques';
  /** Where the implement goes: both hands (default), the near hand only, or once on joined hands. */
  hold?: 'both' | 'near' | 'joined';
};
export type Pattern = SidePattern | FrontPattern;

const L = { torso: 52, ua: 28, fa: 26, th: 38, sh: 36, neck: 15 };
/** The side view reads thin next to the bust, so every limb is drawn wider. */
const W = 1.3;

/**
 * Rep tempo, the one loop period of this figure: lower 1.3 s, hold 0.25 s, lift 1.0 s, rest 0.45 s.
 * Every pattern moves at this pace.
 */
export const TEMPO = { lower: 1.3, hold: 0.25, lift: 1.0, rest: 0.45 } as const;

const CORE: Record<CorePatternId, Pattern> = {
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
  // ---- third batch: machines, floor and bar work ----
  leg_press: {
    ground: 185,
    kneeBend: 'up',
    extras: ['platform'],
    pads: [[[72, 156], [24, 116], 8], [[60, 160], [102, 160], 7]],
    props: [[76, 163, 6, 22, 'post']],
    A: { anchor: 'ik', at: [78, 142], legs: { near: [140, 92], far: [140, 92] }, torso: -50, near: { ua: 150, fa: 110 } },
    B: { anchor: 'ik', at: [78, 142], legs: { near: [116, 116], far: [116, 116] }, torso: -50, near: { ua: 150, fa: 110 } },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [10, 40, 170, 170],
    thumb: [20, 60, 150, 150],
  },
  leg_extension: {
    ground: 185,
    liftFirst: true,
    extras: ['roller'],
    props: [[66, 134, 64, 8, 'pad'], [62, 74, 8, 62, 'pad'], [92, 142, 6, 43, 'post']],
    A: { anchor: 'hip', at: [88, 128], th: 90, sh: 180, torso: -8, near: { ua: 178, fa: 120 } },
    B: { anchor: 'hip', at: [88, 128], th: 90, sh: 88, torso: -8, near: { ua: 178, fa: 120 } },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [30, 40, 170, 170],
    thumb: [50, 60, 140, 140],
  },
  leg_curl: {
    ground: 185,
    liftFirst: true,
    extras: ['roller'],
    props: [[66, 134, 64, 8, 'pad'], [62, 74, 8, 62, 'pad'], [92, 142, 6, 43, 'post'], [108, 110, 24, 7, 'pad']],
    A: { anchor: 'hip', at: [88, 128], th: 90, sh: 92, torso: -8, near: { ua: 178, fa: 120 } },
    B: { anchor: 'hip', at: [88, 128], th: 90, sh: 200, torso: -8, near: { ua: 178, fa: 120 } },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: 1, off: 2.2, w: 10.5 }],
    box: [30, 40, 170, 170],
    thumb: [50, 60, 140, 140],
  },
  hip_thrust: {
    ground: 185,
    liftFirst: true,
    elbowBend: 'up',
    bench: [14, 122, 52, 9],
    A: { anchor: 'ik', at: [98, 152], legs: { near: [134, 178], far: [134, 178] }, torso: -129, near: { ua: 0, fa: 0 }, hands: [98, 146] },
    B: { anchor: 'ik', at: [102, 120], legs: { near: [134, 178], far: [134, 178] }, torso: -90, near: { ua: 0, fa: 0 }, hands: [102, 114] },
    hot: [{ seg: 'torso', a: -0.08, b: 0.2, side: -1, off: 5.5, w: 12 }],
    box: [5, 40, 170, 170],
    thumb: [20, 60, 150, 150],
  },
  calf_raise: {
    ground: 185,
    liftFirst: true,
    A: { anchor: 'feet', at: [100, 178], sh: 0, th: 0, torso: 0, near: { ua: 182, fa: 180 }, toe: [12, 2.5] },
    B: { anchor: 'feet', at: [100, 170], sh: 0, th: 0, torso: 0, near: { ua: 182, fa: 180 }, toe: [10, 9] },
    hot: [{ seg: 'shin', a: 0.1, b: 0.6, side: 1, off: 1.5, w: 8 }],
    box: [20, 10, 175, 175],
    thumb: [40, 15, 145, 145],
  },
  push_up: {
    ground: 185,
    elbowBend: 'up',
    A: { anchor: 'feet', at: [30, 174], sh: 66, th: 66, torso: 66, near: { ua: 0, fa: 0 }, hands: [150, 180], toe: [3, 8] },
    B: { anchor: 'feet', at: [30, 174], sh: 84, th: 84, torso: 84, near: { ua: 0, fa: 0 }, hands: [150, 180], toe: [3, 8] },
    hot: [{ seg: 'torso', a: 0.58, b: 0.95, side: 1, off: 6, w: 12 }],
    box: [15, 55, 170, 170],
    thumb: [20, 70, 150, 150],
  },
  pull_up: {
    ground: 200,
    liftFirst: true,
    elbowBend: 'forward',
    extras: ['bar'],
    A: { anchor: 'hip', at: [92, 118], th: 170, sh: 200, torso: -6, near: { ua: 0, fa: 0 }, hands: [104, 16] },
    B: { anchor: 'hip', at: [94, 88], th: 170, sh: 200, torso: -12, near: { ua: 0, fa: 0 }, hands: [104, 16] },
    hot: [{ seg: 'torso', a: 0.35, b: 0.85, side: -1, off: 5, w: 12 }],
    box: [10, 8, 185, 185],
    thumb: [25, 10, 155, 155],
  },
  crunch: {
    ground: 182,
    liftFirst: true,
    kneeBend: 'up',
    armRel: true,
    A: { anchor: 'ik', at: [104, 170], legs: { near: [146, 180], far: [146, 180] }, torso: -88, near: { ua: 150, fa: 150 } },
    B: { anchor: 'ik', at: [104, 170], legs: { near: [146, 180], far: [146, 180] }, torso: -62, near: { ua: 150, fa: 150 } },
    hot: [{ seg: 'torso', a: 0.2, b: 0.7, side: 1, off: 6, w: 12 }],
    box: [25, 60, 150, 150],
    thumb: [30, 80, 130, 130],
  },
  bent_over_row: {
    ground: 185,
    liftFirst: true,
    A: { anchor: 'feet', at: [100, 178], sh: 8, th: -35, torso: 68, near: { ua: 180, fa: 180 } },
    B: { anchor: 'feet', at: [100, 178], sh: 8, th: -35, torso: 68, near: { ua: 250, fa: 182 } },
    hot: [
      { seg: 'torso', a: 0.3, b: 0.88, side: -1, off: 5, w: 12 },
      { seg: 'ua', a: 0.2, b: 0.85, side: 1, off: 1.5, w: 6 },
    ],
    box: [10, 10, 180, 180],
    thumb: [30, 45, 150, 150],
  },
  seated_row: {
    ground: 185,
    liftFirst: true,
    kneeBend: 'up',
    pulley: [180, 148],
    props: [[30, 160, 66, 8, 'pad'], [58, 168, 6, 17, 'post'], [140, 126, 6, 32, 'pad']],
    A: { anchor: 'ik', at: [62, 150], legs: { near: [132, 152], far: [132, 152] }, torso: 20, near: { ua: 92, fa: 90 } },
    B: { anchor: 'ik', at: [62, 150], legs: { near: [132, 152], far: [132, 152] }, torso: -6, near: { ua: 205, fa: 92 } },
    hot: [{ seg: 'torso', a: 0.3, b: 0.85, side: -1, off: 5, w: 12 }],
    box: [15, 40, 180, 180],
    thumb: [25, 60, 160, 160],
  },
  overhead_extension: {
    ground: 197,
    liftFirst: true,
    A: { anchor: 'feet', at: [100, 190], sh: 0, th: 0, torso: 0, near: { ua: 2, fa: 185 } },
    B: { anchor: 'feet', at: [100, 190], sh: 0, th: 0, torso: 0, near: { ua: 2, fa: 4 } },
    hot: [{ seg: 'ua', a: 0.12, b: 0.88, side: -1, off: 1.8, w: 7 }],
    box: [5, -12, 205, 205],
    thumb: [20, -10, 200, 200],
  },
  front_raise: {
    ground: 185,
    liftFirst: true,
    A: { anchor: 'feet', at: [100, 178], sh: 0, th: 0, torso: 0, near: { ua: 178, fa: 178 } },
    B: { anchor: 'feet', at: [100, 178], sh: 0, th: 0, torso: 0, near: { ua: 90, fa: 90 } },
    hot: [{ seg: 'ua', a: -0.08, b: 0.34, side: -1, off: 1, w: 9 }],
    box: [20, 10, 175, 175],
    thumb: [30, 15, 160, 160],
  },
  dip: {
    ground: 185,
    elbowBend: 'back',
    extras: ['bars'],
    A: { anchor: 'hip', at: [91, 109], th: 175, sh: 255, torso: 10, near: { ua: 0, fa: 0 }, hands: [102, 112] },
    B: { anchor: 'hip', at: [89, 135], th: 175, sh: 255, torso: 10, near: { ua: 0, fa: 0 }, hands: [102, 112] },
    hot: [{ seg: 'torso', a: 0.58, b: 0.95, side: 1, off: 6, w: 12 }],
    box: [15, 15, 175, 175],
    thumb: [30, 30, 150, 150],
  },
  incline_press: {
    ground: 185,
    pads: [[[118, 153], [62, 114], 8]],
    props: [[100, 146, 40, 8, 'pad'], [118, 154, 6, 31, 'post']],
    A: { anchor: 'hip', at: [122, 140], th: 95, sh: 178, torso: -55, near: { ua: 15, fa: 15 } },
    B: { anchor: 'hip', at: [122, 140], th: 95, sh: 178, torso: -55, near: { ua: 150, fa: -15 } },
    hot: [{ seg: 'torso', a: 0.58, b: 0.95, side: 1, off: 6, w: 12 }],
    box: [20, 20, 170, 170],
    thumb: [30, 40, 150, 150],
  },
  goblet_squat: {
    ground: 185,
    armRel: true,
    A: { anchor: 'feet', at: [96, 178], sh: 4, th: -4, torso: -4, near: { ua: 160, fa: 20 } },
    B: { anchor: 'feet', at: [96, 178], sh: 34, th: -80, torso: 30, near: { ua: 160, fa: 20 } },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [20, 15, 175, 175],
    thumb: [40, 20, 150, 165],
  },
  front_squat: {
    ground: 185,
    armRel: true,
    A: { anchor: 'feet', at: [96, 178], sh: 4, th: -4, torso: -4, near: { ua: 103, fa: -51 } },
    B: { anchor: 'feet', at: [96, 178], sh: 34, th: -80, torso: 30, near: { ua: 103, fa: -51 } },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [20, 15, 175, 175],
    thumb: [40, 20, 150, 165],
  },
  air_squat: {
    ground: 185,
    A: { anchor: 'feet', at: [96, 178], sh: 4, th: -4, torso: -4, near: { ua: 88, fa: 88 } },
    B: { anchor: 'feet', at: [96, 178], sh: 34, th: -80, torso: 30, near: { ua: 88, fa: 88 } },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [20, 15, 175, 175],
    thumb: [40, 20, 150, 165],
  },
  // ---- fourth batch: the variants that kept the bust ----
  single_leg_press: {
    ground: 185,
    kneeBend: 'up',
    extras: ['platform'],
    pads: [[[72, 156], [24, 116], 8], [[60, 160], [102, 160], 7]],
    props: [[76, 163, 6, 22, 'post']],
    // The working leg pushes the sled; the other rests bent on the seat.
    A: { anchor: 'ik', at: [78, 142], legs: { near: [140, 92], far: [104, 166] }, torso: -50, near: { ua: 150, fa: 110 } },
    B: { anchor: 'ik', at: [78, 142], legs: { near: [116, 116], far: [104, 166] }, torso: -50, near: { ua: 150, fa: 110 } },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [10, 40, 170, 170],
    thumb: [20, 60, 150, 150],
  },
  lying_leg_curl: {
    ground: 185,
    liftFirst: true,
    extras: ['roller'],
    bench: [20, 130, 140, 9],
    // Face down, head to the right: the torso points right so the chest faces the bench.
    A: { anchor: 'hip', at: [88, 118], th: 270, sh: 270, torso: 90, near: { ua: 180, fa: 160 }, toe: [-2, 9] },
    B: { anchor: 'hip', at: [88, 118], th: 270, sh: 20, torso: 90, near: { ua: 180, fa: 160 }, toe: [-10, -3] },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: 1, off: 2.2, w: 10.5 }],
    box: [5, 30, 170, 170],
    thumb: [15, 50, 150, 150],
  },
  glute_bridge: {
    ground: 184,
    liftFirst: true,
    elbowBend: 'up',
    A: { anchor: 'ik', at: [98, 170], legs: { near: [136, 178], far: [136, 178] }, torso: -90, near: { ua: 0, fa: 0 }, hands: [74, 180] },
    B: { anchor: 'ik', at: [100, 140], legs: { near: [136, 178], far: [136, 178] }, torso: -125, near: { ua: 0, fa: 0 }, hands: [74, 180] },
    hot: [{ seg: 'torso', a: -0.08, b: 0.2, side: -1, off: 5.5, w: 12 }],
    box: [15, 60, 150, 150],
    thumb: [25, 80, 140, 140],
  },
  barbell_glute_bridge: {
    ground: 184,
    liftFirst: true,
    elbowBend: 'up',
    A: { anchor: 'ik', at: [98, 170], legs: { near: [136, 178], far: [136, 178] }, torso: -90, near: { ua: 0, fa: 0 }, hands: [98, 164] },
    B: { anchor: 'ik', at: [100, 140], legs: { near: [136, 178], far: [136, 178] }, torso: -125, near: { ua: 0, fa: 0 }, hands: [100, 134] },
    hot: [{ seg: 'torso', a: -0.08, b: 0.2, side: -1, off: 5.5, w: 12 }],
    box: [15, 60, 150, 150],
    thumb: [25, 80, 140, 140],
  },
  decline_push_up: {
    ground: 185,
    elbowBend: 'up',
    bench: [8, 120, 44, 9],
    A: { anchor: 'feet', at: [30, 112], sh: 96.4, th: 96.4, torso: 96.4, near: { ua: 0, fa: 0 }, hands: [152, 180], toe: [3, 8] },
    B: { anchor: 'feet', at: [30, 112], sh: 112, th: 112, torso: 112, near: { ua: 0, fa: 0 }, hands: [152, 180], toe: [3, 8] },
    hot: [{ seg: 'torso', a: 0.58, b: 0.95, side: 1, off: 6, w: 12 }],
    box: [5, 40, 175, 175],
    thumb: [15, 60, 160, 160],
  },
  seated_calf_raise: {
    ground: 185,
    liftFirst: true,
    kneeBend: 'up',
    elbowBend: 'down',
    props: [[46, 136, 52, 8, 'pad'], [68, 144, 6, 41, 'post']],
    A: { anchor: 'ik', at: [80, 128], legs: { near: [118, 179], far: [118, 179] }, torso: 6, near: { ua: 0, fa: 0 }, hands: [112, 118], toe: [12, 2.5] },
    B: { anchor: 'ik', at: [80, 128], legs: { near: [118, 171], far: [118, 171] }, torso: 6, near: { ua: 0, fa: 0 }, hands: [112, 110], toe: [10, 9] },
    hot: [{ seg: 'shin', a: 0.1, b: 0.6, side: 1, off: 1.5, w: 8 }],
    box: [25, 40, 160, 160],
    thumb: [45, 60, 130, 130],
  },
};

export const PATTERNS: Record<PatternId, Pattern> = {
  ...CORE,
  ...UPPER_PATTERNS,
  ...CORE_PATTERNS,
  ...LOWER_PATTERNS,
  ...CARDIO_PATTERNS,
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
map('leg_press', 'none', ['Leg Press', 'Narrow Stance Leg Press', 'Wide Stance Leg Press', 'Horizontal Leg Press']);
map('leg_extension', 'none', ['Leg Extension']);
map('leg_curl', 'none', ['Seated Leg Curl', 'Leg Curl']);
map('hip_thrust', 'barbell', ['Hip Thrust', 'Barbell Hip Thrust', 'Smith Machine Hip Thrust']);
map('calf_raise', 'none', ['Standing Calf Raise', 'Calves', 'Smith Machine Calf Raise']);
map('calf_raise', 'dumbbell', ['Dumbbell Calf Raise']);
map('push_up', 'none', ['Push Up', 'Wide Push Up', 'Diamond Push Up', 'Weighted Push Up', 'Plyometric Push Up']);
map('pull_up', 'none', ['Pull Up', 'Chin Up', 'Wide Grip Pull Up', 'Neutral Grip Pull Up', 'Weighted Pull Up', 'Band Assisted Pull Up']);
map('crunch', 'none', ['Crunches', 'Weighted Crunch']);
map('bent_over_row', 'barbell', ['Barbell Row', 'Pendlay Row', 'Reverse Grip Barbell Row', 'Smith Machine Row', 'T-Bar Row']);
map('bent_over_row', 'dumbbell', ['Two Dumbbell Bent Over Row']);
map('seated_row', 'cable_bar', ['Seated Row', 'Cable Row', 'Wide Grip Cable Row', 'Reverse Grip Cable Row']);
map('overhead_extension', 'dumbbell', ['Overhead Tricep Extension', 'Kettlebell Overhead Extension']);
map('front_raise', 'dumbbell', ['Front Raise']);
map('front_raise', 'barbell', ['Barbell Front Raise', 'Plate Front Raise']);
map('dip', 'none', ['Chest Dip', 'Tricep Dip', 'Weighted Dip', 'Ring Dip']);
map('incline_press', 'barbell', ['Incline Bench Press', 'Smith Machine Incline Press']);
map('incline_press', 'dumbbell', ['Incline Press', 'Incline Dumbbell Press']);
map('goblet_squat', 'dumbbell', ['Goblet Squat', 'Sumo Squat']);
map('front_squat', 'barbell', ['Front Squat', 'Smith Machine Front Squat']);
map('air_squat', 'none', ['Bodyweight Squat']);
map('single_leg_press', 'none', ['Single Leg Press']);
map('lying_leg_curl', 'none', ['Lying Leg Curl']);
map('glute_bridge', 'none', ['Glute Bridge']);
map('barbell_glute_bridge', 'barbell', ['Barbell Glute Bridge']);
map('decline_push_up', 'none', ['Decline Push Up']);
map('seated_calf_raise', 'none', ['Seated Calf Raise']);

/** Every catalog name with a hand-checked movement, for tests. */
export const MAPPED_NAMES = Object.keys(MOVEMENTS);

/** What the resolver may know besides the name: the exercise's primary muscle and equipment slugs. */
export type ExerciseMeta = { primary?: string | null; equipment?: string | null };

/** The implement a figure holds for an equipment slug (a kettlebell reads like a dumbbell in side view). */
const implementFor = (equipment?: string | null): Implement =>
  equipment === 'barbell' ? 'barbell' : equipment === 'dumbbell' || equipment === 'kettlebell' ? 'dumbbell' : equipment === 'cable' ? 'cable_bar' : 'none';

type Rule = [RegExp, PatternId | ((m: ExerciseMeta, name: string) => PatternId), Implement?];

/**
 * Name rules for every exercise without a hand-checked mapping, custom ones included (DR-0041). Checked in order,
 * so the specific ones come first. The implement comes from the equipment unless the rule fixes it.
 */
const RULES: Rule[] = [
  // Mobility and stretches: one of three held stretches, by the body area that stretches.
  [
    /stretch|pose\b|dislocate|wall slide|cat cow|open book|thread the needle|thoracic|hip switch|leg swings|greatest|deep squat hold|ankle mobil|downward dog/i,
    (m) => (m.primary === 'hamstrings' || m.primary === 'calves' ? 'stretch_forward_fold' : ['quadriceps', 'glutes', 'adductors', 'abductors'].includes(m.primary ?? '') ? 'stretch_kneeling_lunge' : 'stretch_child_pose'),
    'none',
  ],
  [/leg press/i, 'leg_press'],
  [/seated calf/i, 'seated_calf_raise'],
  [/calf raise|^calves$|tibialis/i, 'calf_raise'],
  [/hip thrust/i, 'hip_thrust', 'barbell'],
  [/glute bridge|frog pump/i, 'glute_bridge'],
  [/kickback|donkey kick/i, (m, n) => (m.primary === 'triceps' || /tricep/i.test(n) ? 'triceps_kickback' : 'glute_kickback')],
  [/reverse nordic|nordic/i, 'nordic_curl', 'none'],
  [/glute ham/i, 'nordic_curl', 'none'],
  [/lying leg curl|stability ball leg curl/i, 'lying_leg_curl', 'none'],
  [/standing.*leg curl|kneeling leg curl|single leg curl/i, 'standing_leg_curl', 'none'],
  [/leg curl/i, 'leg_curl', 'none'],
  [/leg extension/i, 'leg_extension', 'none'],
  [/good morning/i, 'good_morning', 'barbell'],
  [/swing|slam/i, 'kettlebell_swing', 'dumbbell'],
  [/sumo deadlift/i, 'sumo_deadlift', 'barbell'],
  [/deadlift|rack pull|pull through|\brdl\b/i, 'hinge'],
  [/clean|snatch|jerk/i, 'power_clean'],
  [/thruster|wall ball|zercher|front squat/i, 'front_squat'],
  [/step up/i, 'step_up'],
  [/lunge|split squat|bulgarian|curtsy|cossack/i, 'lunge', 'dumbbell'],
  [/wall sit/i, 'wall_sit', 'none'],
  [/goblet|sumo squat|dumbbell squat|kettlebell squat/i, 'goblet_squat', 'dumbbell'],
  [/bodyweight squat|jump squat|pistol|shrimp|skater|sissy|box squat/i, 'air_squat', 'none'],
  [/squat/i, 'squat', 'barbell'],
  [/burpee|get up/i, 'burpee', 'none'],
  [/jump|jack|skip/i, 'jump', 'none'],
  [/sled|tire flip/i, 'sled_push', 'none'],
  [/treadmill|running|sprint|high knees|elliptical|stair|swim/i, 'run', 'none'],
  [/walk|carry|farmer/i, 'walk', 'dumbbell'],
  [/bike|cycling/i, 'cycle', 'none'],
  [/rowing machine|\berg\b/i, 'rowing_machine', 'none'],
  [/decline push/i, 'decline_push_up', 'none'],
  [/push up|push-up/i, 'push_up', 'none'],
  [/pull up|chin up|muscle up|dead hang/i, 'pull_up', 'none'],
  [/bench dip/i, 'bench_dip', 'none'],
  [/\bdip\b/i, 'dip', 'none'],
  [/hanging|toes to bar|captain/i, 'hanging_leg_raise', 'none'],
  [/leg raise|flutter|v-up|heel touch/i, 'lying_leg_raise', 'none'],
  [/side plank|copenhagen/i, 'side_plank', 'none'],
  [/plank/i, 'plank', 'none'],
  [/dead bug|hollow/i, 'dead_bug', 'none'],
  [/crunch|sit up/i, 'crunch', 'none'],
  [/rollout|ab wheel/i, 'ab_rollout', 'none'],
  [/mountain climber|bear crawl/i, 'mountain_climber', 'none'],
  [/back extension|hyperextension/i, 'back_extension', 'none'],
  [/superman|bird dog|prone|cobra|snow angel/i, 'superman', 'none'],
  [/twist|woodchop|rotary|windmill|halo|pallof|landmine rotation/i, 'russian_twist', 'none'],
  [/external rotation|internal rotation|cuban/i, 'external_rotation'],
  [/rear delt fly|reverse pec deck|face pull|pull apart/i, 'rear_delt_fly'],
  [/fly|crossover|pec deck/i, 'chest_fly_front'],
  [/side bend/i, 'side_bend'],
  [/straight arm pulldown/i, 'straight_arm_pulldown', 'cable_bar'],
  [/pullover/i, 'pullover', 'dumbbell'],
  [/pulldown/i, (m) => (m.primary === 'triceps' ? 'triceps_pushdown' : 'vertical_pull'), 'cable_bar'],
  [/upright row/i, 'upright_row'],
  [/shrug|neck/i, 'shrug'],
  [/inverted row/i, 'inverted_row', 'none'],
  [/single arm.*row|one arm.*row|kettlebell row|landmine row/i, 'one_arm_row', 'dumbbell'],
  [/(seated|cable|machine|chest supported|high|low|band|iso-lateral).*row|row machine/i, 'seated_row', 'cable_bar'],
  [/row/i, 'bent_over_row'],
  [/skull|lying.*extension|jm press|tate press/i, 'skull_crusher'],
  [/overhead.*extension|overhead.*tricep/i, 'overhead_extension', 'dumbbell'],
  [/pushdown|tricep extension/i, 'triceps_pushdown', 'cable_bar'],
  [/wrist|roller|pinch/i, 'wrist_curl'],
  [/curl/i, 'curl'],
  [/lateral raise|scaption|y raise|lateral to front/i, 'lateral_raise', 'dumbbell'],
  [/front raise|battle rope/i, 'front_raise'],
  [/adduct|abduct|fire hydrant|lateral walk|side lying/i, (m) => (m.primary === 'adductors' ? 'lunge' : 'glute_kickback'), 'none'],
  [/incline.*press/i, 'incline_press'],
  [/press/i, (m) => (m.primary === 'shoulders' ? 'vertical_press' : 'horizontal_press')],
];

/** The pattern that best stands for a muscle, for anything no rule recognises. */
const BY_MUSCLE: Record<string, PatternId> = {
  chest: 'horizontal_press',
  upper_back: 'bent_over_row',
  lats: 'vertical_pull',
  shoulders: 'vertical_press',
  biceps: 'curl',
  triceps: 'triceps_pushdown',
  forearms: 'wrist_curl',
  abdominals: 'crunch',
  quadriceps: 'squat',
  hamstrings: 'hinge',
  glutes: 'hip_thrust',
  calves: 'calf_raise',
  adductors: 'lunge',
  abductors: 'glute_kickback',
  lower_back: 'back_extension',
  traps: 'shrug',
  neck: 'shrug',
  cardio: 'run',
  full_body: 'burpee',
  other: 'air_squat',
};

/**
 * The movement figure for an exercise: the hand-checked catalog mapping first, then the name rules, then the
 * pattern of its primary muscle. Null only without a recognisable name and without a known muscle.
 */
export function movementFor(name: string | undefined | null, meta: ExerciseMeta = {}): Movement | null {
  if (!name) return null;
  const mapped = MOVEMENTS[name];
  if (mapped) return mapped;
  for (const [re, target, implement] of RULES) {
    if (!re.test(name)) continue;
    const pattern = typeof target === 'function' ? target(meta, name) : target;
    return withImplement(pattern, implement ?? implementFor(meta.equipment));
  }
  const byMuscle = meta.primary ? BY_MUSCLE[meta.primary] : undefined;
  return byMuscle ? withImplement(byMuscle, implementFor(meta.equipment)) : null;
}

/** A cable needs a pulley to run to: on a pattern without one the figure holds nothing instead of a loose line. */
function withImplement(pattern: PatternId, implement: Implement): Movement {
  const p = PATTERNS[pattern];
  const cable = implement === 'cable_bar' || implement === 'rope';
  return { pattern, implement: cable && (p.view === 'front' || !p.pulley) ? 'none' : implement };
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

/**
 * Two-bone IK from `root` to `target` (a leg by default): of the two possible middle joints it keeps the one on the
 * `bend` side (forward = larger x, back = smaller x, up = smaller y, down = larger y). Out of reach, the end stays on
 * the root -> target line.
 */
export function ik(root: P, target: P, bend: Bend = 'forward', a = L.th, b = L.sh): { knee: P; ankle: P } {
  const hip = root;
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
  const pick = { forward: k1[0] > k2[0], back: k1[0] < k2[0], up: k1[1] < k2[1], down: k1[1] > k2[1] }[bend];
  const knee = pick ? k1 : k2;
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
    ({ knee, ankle } = ik(hip, p.legs.near, pat.kneeBend));
    const fl = ik(hip, p.legs.far, pat.kneeBend);
    farLeg = { hip: add(hip, farOff), knee: add(fl.knee, farOff), ankle: add(fl.ankle, farOff) };
  } else {
    hip = p.at;
    knee = add(hip, v(p.th ?? 180, L.th));
    ankle = add(knee, v(p.sh ?? 180, L.sh));
  }
  const shoulder = add(hip, v(p.torso, L.torso));
  const head = add(shoulder, v(p.torso, L.neck));
  const arm = (ang: Arm, off: P) => {
    const s = add(shoulder, off);
    // Hands held on something fixed (floor, bar, handles): the elbow follows by IK.
    if (p.hands) {
      const { knee: elbow, ankle: hand } = ik(s, add(p.hands, off), pat.elbowBend ?? 'back', L.ua, L.fa);
      return { shoulder: s, elbow, hand };
    }
    const ua = pat.armRel ? p.torso + ang.ua : ang.ua;
    const fa = pat.armRel ? p.torso + ang.fa : ang.fa;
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
  const [p1, p2] =
    h.seg === 'torso' ? [j.hip, j.shoulder] : h.seg === 'thigh' ? [j.hip, j.knee] : h.seg === 'shin' ? [j.knee, j.ankle] : [j.near.shoulder, j.near.elbow];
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
  if (kind === 'none') return [];
  return [
    { k: 'rect', x: f(x - 10), y: f(y - 4.5), w: 20, h: 9, rx: 3, paint: 'plate', stroke: 'iron', sw: 1.3 },
    { k: 'rect', x: f(x - 3), y: f(y - 2), w: 6, h: 4, rx: 1, paint: 'iron' },
  ];
}

/** Machine parts that sit at the body rather than in the hand. */
function extraShapes(kind: 'roller' | 'platform' | 'bars' | 'bar', j: Joints, ground: number): Shape[] {
  if (kind === 'roller') {
    // The pad a leg extension or leg curl pushes, just above the ankle.
    const at = add(j.ankle, [0, -4]);
    return [{ k: 'circle', cx: f(at[0]), cy: f(at[1]), r: 6, paint: 'bench', stroke: 'ironDim', sw: 1.2 }];
  }
  if (kind === 'platform') {
    // A leg-press sled under the feet, square to the push.
    const d = [j.ankle[0] - j.hip[0], j.ankle[1] - j.hip[1]];
    const n = Math.hypot(d[0], d[1]) || 1;
    const px = -d[1] / n,
      py = d[0] / n;
    const c = add(j.ankle, [(d[0] / n) * 6, (d[1] / n) * 6]);
    return [{ k: 'line', x1: f(c[0] - px * 18), y1: f(c[1] - py * 18), x2: f(c[0] + px * 18), y2: f(c[1] + py * 18), paint: 'bench', sw: 6 }];
  }
  if (kind === 'bars') {
    // Parallel dip bars seen end-on, on a post to the floor.
    const [x, y] = j.near.hand;
    return [
      { k: 'rect', x: f(x - 2), y: f(y + 3), w: 4, h: f(ground - y - 3), rx: 0, paint: 'ironDim' },
      { k: 'circle', cx: f(x), cy: f(y), r: 4, paint: 'iron' },
    ];
  }
  // A pull-up bar seen end-on.
  const [x, y] = j.near.hand;
  return [{ k: 'circle', cx: f(x), cy: f(y - 1), r: 3.5, paint: 'iron' }];
}

const glowLayer = (t: number, make: (paint: Paint) => Shape[]): Shape[] => [
  { k: 'glow', opacity: f(0.25 + 0.5 * t), shapes: make('halo') },
  ...make('hot'),
];

function sideScene(pat: SidePattern, implement: Implement, t: number): Shape[] {
  const pose = lerp(pat.A, pat.B, t);
  const j = solve(pose, pat);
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
  for (const [a, b, w] of pat.pads ?? []) s.push({ k: 'line', x1: a[0], y1: a[1], x2: b[0], y2: b[1], paint: 'bench', sw: w });
  const extras = pat.extras ?? [];
  // Dip bars: the post stands behind the body, the bar itself is drawn over the hand.
  if (extras.includes('bars')) s.push(...extraShapes('bars', j, pat.ground).slice(0, 1));
  // Body.
  const back = v(j.torso - 90, 4.5);
  s.push({ k: 'circle', cx: f(j.hip[0] + back[0]), cy: f(j.hip[1] + back[1]), r: f(10.5 * W), paint: 'skin' });
  s.push(...limb(j.hip, j.shoulder, 11, 12, 'skin', 1.08));
  s.push(...limb(j.shoulder, add(j.shoulder, v(j.torso, 9)), 4.6, 4, 'skin', 1));
  s.push({ k: 'ellipse', cx: f(j.head[0]), cy: f(j.head[1]), rx: 9.6, ry: 10.6, rot: f(j.torso), paint: 'skin' });
  s.push(...limb(j.hip, j.knee, 9.5, 6.5, 'skin'), ...limb(j.knee, j.ankle, 6.2, 4.4, 'skin', 1.25));
  s.push(...limb(j.ankle, add(j.ankle, pose.toe ?? [12, 2.5]), 4.4, 3, 'skin', 1));
  if (extras.includes('roller')) s.push(...extraShapes('roller', j, pat.ground));
  if (extras.includes('platform')) s.push(...extraShapes('platform', j, pat.ground));
  // Worked muscle: soft glow behind, then the shape; the glow rises with contraction.
  // Trunk and leg muscles go under the near arm, arm muscles on it.
  const trunk = pat.hot.filter((h) => h.seg !== 'ua');
  const arms = pat.hot.filter((h) => h.seg === 'ua');
  if (trunk.length) s.push(...glowLayer(t, (paint) => trunk.flatMap((h) => hotShape(j, h, paint))));
  s.push(...limb(j.near.shoulder, j.near.elbow, 6.6, 4.6, 'skin'), ...limb(j.near.elbow, j.near.hand, 4.6, 3.4, 'skin', 1.12));
  if (arms.length) s.push(...glowLayer(t, (paint) => arms.flatMap((h) => hotShape(j, h, paint))));
  s.push(...implementShapes(implement, j.near.hand, pat.pulley));
  s.push({ k: 'circle', cx: f(j.near.hand[0]), cy: f(j.near.hand[1]), r: f(3.6 * W), paint: 'skin' });
  // A bar held in the hands shows over the fist, as seen from the side.
  if (extras.includes('bar')) s.push(...extraShapes('bar', j, pat.ground));
  if (extras.includes('bars')) s.push(...extraShapes('bars', j, pat.ground).slice(1));
  return s;
}

/**
 * Front view, centred on x = 100: for movements that happen side to side (lateral raise, fly, twist, side bend).
 * The torso can lean sideways (`tilt`, degrees, positive leans to the viewer's right) around the hip; arms mirror
 * each other unless `left` gives the other arm's angles (mirrored convention) or `hands` joins both on one point.
 */
function frontScene(pat: FrontPattern, implement: Implement, t: number): Shape[] {
  const pose = lerp(pat.A, pat.B, t);
  const cx = 100;
  const mirror = (p: P): P => [2 * cx - p[0], p[1]];
  const s: Shape[] = [{ k: 'floor', y: pat.ground }];
  const seated = pat.legs === 'seated';
  const hip: P = seated ? [cx, 150] : [cx, 104];
  // A point of the upper body, given relative to the hip, after the sideways lean.
  const r = rad(pose.tilt ?? 0);
  const body = (dx: number, dy: number): P => [hip[0] + dx * Math.cos(r) - dy * Math.sin(r), hip[1] + dx * Math.sin(r) + dy * Math.cos(r)];

  // Legs: standing straight, or seated with the knees up toward the viewer and the feet just off the floor.
  const legR: [P, P, P] = seated
    ? [[cx + 9, 152], [cx + 15, 130], [cx + 17, 156]]
    : [[cx + 9, 106], [cx + 10.5, 142], [cx + 11, 178]];
  for (const m of [(p: P) => p, mirror]) {
    const [h, k, a] = legR.map(m) as [P, P, P];
    s.push(...limb(h, k, 9.5, 6.5, 'skin'), ...limb(k, a, 6.2, 4.4, 'skin', 1.25));
    s.push(...limb(a, m([legR[2][0] + 5, legR[2][1] + 3]), 4.4, 3.4, 'skin', 1));
  }
  s.push({ k: 'ellipse', cx, cy: hip[1], rx: f(12.5 * W), ry: f(9 * W), rot: 0, paint: 'skin' });

  // Torso, shoulders, neck and head lean together.
  s.push(...limb(body(0, -4), body(0, -38), 10.5, 13, 'skin', 1));
  const shR = body(21, -43),
    shL = body(-21, -43);
  s.push(...limb(shR, shL, 7.5, 7.5, 'skin', 1));
  s.push(...limb(body(0, -48), body(0, -60), 5, 4.4, 'skin', 1));
  const head = body(0, -70);
  s.push({ k: 'ellipse', cx: f(head[0]), cy: f(head[1]), rx: 9.6, ry: 10.6, rot: f(pose.tilt ?? 0), paint: 'skin' });

  // Arms: by IK onto joined hands, by their own angles, or mirrored.
  const armTo = (sh: P, ang: { ua: number; fa: number }) => {
    const elbow = add(sh, v(ang.ua, L.ua));
    return { elbow, hand: add(elbow, v(ang.fa, L.fa)) };
  };
  const right = pose.hands ? (({ knee, ankle }) => ({ elbow: knee, hand: ankle }))(ik(shR, pose.hands, 'down', L.ua, L.fa)) : armTo(shR, pose);
  const left = pose.hands
    ? (({ knee, ankle }) => ({ elbow: knee, hand: ankle }))(ik(shL, pose.hands, 'down', L.ua, L.fa))
    : armTo(shL, { ua: -(pose.left?.ua ?? pose.ua), fa: -(pose.left?.fa ?? pose.fa) });
  for (const [sh, arm] of [[shR, right], [shL, left]] as const) {
    s.push(...limb(sh, arm.elbow, 6.6, 4.6, 'skin'), ...limb(arm.elbow, arm.hand, 4.6, 3.4, 'skin', 1.12));
  }

  // Worked muscle.
  const hot = pat.hot ?? 'delts';
  const patches = (paint: Paint): Shape[] =>
    hot === 'chest'
      ? [1, -1].flatMap((sd) => limb(body(sd * 4, -37), body(sd * 14, -33), 4.6, 3.8, paint, 1.3))
      : hot === 'obliques'
        ? [1, -1].flatMap((sd) => limb(body(sd * 11, -30), body(sd * 10, -12), 4, 3.4, paint, 1.3))
        : [
            ...limb(add(shR, v(pose.ua, 1)), add(shR, v(pose.ua, 11)), 4.8, 3.6, paint, 1.3),
            ...limb(add(shL, v(-(pose.left?.ua ?? pose.ua), 1)), add(shL, v(-(pose.left?.ua ?? pose.ua), 11)), 4.8, 3.6, paint, 1.3),
          ];
  s.push(...glowLayer(t, patches));

  // Hands and what they hold: in each hand, only the near (viewer's right) hand, or once for joined hands.
  const hold = pat.hold ?? (pose.hands ? 'joined' : 'both');
  const hands = hold === 'joined' ? [right.hand] : hold === 'near' ? [right.hand, left.hand] : [right.hand, left.hand];
  hands.forEach((h, i) => {
    if (hold === 'both' || i === 0) s.push(...implementShapes(implement, h));
    s.push({ k: 'circle', cx: f(h[0]), cy: f(h[1]), r: f(3.6 * W), paint: 'skin' });
  });
  if (hold === 'joined') s.push({ k: 'circle', cx: f(left.hand[0]), cy: f(left.hand[1]), r: f(3.6 * W), paint: 'skin' });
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
