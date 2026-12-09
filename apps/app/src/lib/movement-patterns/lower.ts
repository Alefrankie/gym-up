// Movement patterns for legs, glutes, hinges and pulls (DR-0041). Same conventions as movement.ts.
import type { Pattern } from '../movement';

export const LOWER_PATTERNS = {
  good_morning: {
    ground: 185,
    armRel: true,
    // Bar on the upper back (the squat's arms), a hip hinge with soft knees.
    A: { anchor: 'feet', at: [100, 178], sh: 2, th: -2, torso: -2, near: { ua: 200, fa: -10 } },
    B: { anchor: 'feet', at: [100, 178], sh: 12, th: -32, torso: 78, near: { ua: 200, fa: -10 } },
    hot: [
      { seg: 'thigh', a: 0.1, b: 0.85, side: 1, off: 2.2, w: 10 },
      { seg: 'torso', a: -0.04, b: 0.34, side: -1, off: 5.5, w: 12 },
    ],
    box: [10, 10, 180, 180],
    thumb: [30, 40, 150, 150],
  },
  kettlebell_swing: {
    ground: 185,
    liftFirst: true,
    // Hiked between the legs, then the hips snap through and the bell floats to shoulder height.
    A: { anchor: 'feet', at: [100, 178], sh: 14, th: -40, torso: 62, near: { ua: 210, fa: 215 } },
    B: { anchor: 'feet', at: [100, 178], sh: 0, th: 0, torso: -3, near: { ua: 90, fa: 90 } },
    hot: [
      { seg: 'torso', a: -0.08, b: 0.2, side: -1, off: 5.5, w: 12 },
      { seg: 'thigh', a: 0.1, b: 0.85, side: 1, off: 2.2, w: 10 },
    ],
    box: [10, 10, 180, 180],
    thumb: [20, 12, 175, 175],
  },
  glute_kickback: {
    ground: 184,
    liftFirst: true,
    farToe: [-10, 3],
    // On all fours, head to the right: hands under the shoulders, the near leg drives back and up.
    A: {
      anchor: 'hip', at: [84, 138], th: 180, sh: 270, torso: 80,
      near: { ua: 0, fa: 0 }, hands: [135, 179], toe: [-10, 3], farLeg: { th: 180, sh: 270 },
    },
    B: {
      anchor: 'hip', at: [84, 138], th: 282, sh: 284, torso: 80,
      near: { ua: 0, fa: 0 }, hands: [135, 179], toe: [-3, 10], farLeg: { th: 180, sh: 270 },
    },
    hot: [{ seg: 'torso', a: -0.08, b: 0.2, side: -1, off: 5.5, w: 12 }],
    box: [0, 30, 175, 175],
    thumb: [2, 50, 162, 162],
  },
  standing_leg_curl: {
    ground: 185,
    liftFirst: true,
    elbowBend: 'down',
    props: [[124, 90, 6, 95, 'post'], [118, 86, 18, 6, 'pad']],
    // Holding a post, the near heel curls to the glute while the far leg stands.
    A: {
      anchor: 'hip', at: [96, 104], th: 180, sh: 180, torso: 4,
      near: { ua: 0, fa: 0 }, hands: [124, 92], farLeg: { th: 180, sh: 180 },
    },
    B: {
      anchor: 'hip', at: [96, 104], th: 174, sh: 305, torso: 4,
      near: { ua: 0, fa: 0 }, hands: [124, 92], toe: [-9, 8.4], farLeg: { th: 180, sh: 180 },
    },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: 1, off: 2.2, w: 10.5 }],
    box: [20, 10, 175, 175],
    thumb: [30, 15, 170, 170],
  },
  straight_arm_pulldown: {
    ground: 185,
    liftFirst: true,
    pulley: [168, 8],
    // Slight hinge facing the stack: straight arms sweep from overhead to the thighs.
    A: { anchor: 'feet', at: [86, 178], sh: 4, th: -10, torso: 22, near: { ua: 30, fa: 30 } },
    B: { anchor: 'feet', at: [86, 178], sh: 4, th: -10, torso: 22, near: { ua: 168, fa: 168 } },
    hot: [{ seg: 'torso', a: 0.35, b: 0.85, side: -1, off: 5, w: 12 }],
    box: [10, 0, 185, 185],
    thumb: [25, 22, 165, 165],
  },
  inverted_row: {
    ground: 185,
    liftFirst: true,
    elbowBend: 'down',
    extras: ['bar'],
    props: [[50, 93, 4, 92, 'post']],
    // Face up under a bar, heels on the floor and the body straight: the chest pulls up to the bar.
    A: {
      anchor: 'feet', at: [160, 176], sh: -72, th: -72, torso: -72,
      near: { ua: 0, fa: 0 }, hands: [52, 90], toe: [4, -11],
    },
    B: {
      anchor: 'feet', at: [160, 176], sh: -60, th: -60, torso: -60,
      near: { ua: 0, fa: 0 }, hands: [52, 90], toe: [4, -11],
    },
    hot: [
      { seg: 'torso', a: 0.3, b: 0.88, side: -1, off: 5, w: 12 },
      { seg: 'ua', a: 0.2, b: 0.85, side: 1, off: 1.5, w: 6 },
    ],
    box: [5, 30, 180, 180],
    thumb: [22, 50, 152, 152],
  },
  step_up: {
    ground: 185,
    liftFirst: true,
    farToe: [10, 7],
    props: [[106, 152, 46, 33, 'pad']],
    // Near foot on the box: drive up from the floor to standing on it.
    A: { anchor: 'ik', at: [98, 118], legs: { near: [128, 146], far: [78, 176] }, torso: 14, near: { ua: 182, fa: 180 } },
    B: { anchor: 'ik', at: [122, 78], legs: { near: [128, 146], far: [102, 148] }, torso: 2, near: { ua: 182, fa: 180 } },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [15, 0, 185, 185],
    thumb: [35, 10, 160, 160],
  },
  sumo_deadlift: {
    ground: 185,
    // Wide stance seen from the side: the hips sit low and the chest stays tall, the bar from the floor to standing.
    A: { anchor: 'feet', at: [100, 178], sh: 2, th: -2, torso: 2, near: { ua: 180, fa: 180 } },
    B: { anchor: 'feet', at: [100, 178], sh: 35, th: -85, torso: 50, near: { ua: 180, fa: 180 } },
    hot: [
      { seg: 'torso', a: -0.08, b: 0.2, side: -1, off: 5.5, w: 12 },
      { seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 },
    ],
    box: [10, 10, 180, 180],
    thumb: [30, 40, 150, 150],
  },
  nordic_curl: {
    ground: 184,
    extras: ['roller'],
    // Kneeling with the ankles pinned: the straight body leans forward slowly and pulls back up.
    A: { anchor: 'feet', at: [24, 176], sh: 90, th: 0, torso: 0, near: { ua: 170, fa: 100 }, toe: [-3, 8] },
    B: { anchor: 'feet', at: [24, 176], sh: 90, th: 58, torso: 58, near: { ua: 150, fa: 130 }, toe: [-3, 8] },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: 1, off: 2.2, w: 10.5 }],
    box: [5, 20, 178, 178],
    thumb: [6, 34, 170, 170],
  },
  wall_sit: {
    ground: 185,
    props: [[40, 20, 10, 165, 'post']],
    // Back flat on the wall, thighs level: a hold, only the breath moves.
    A: { anchor: 'hip', at: [68, 140], th: 90, sh: 180, torso: 0, near: { ua: 165, fa: 120 } },
    B: { anchor: 'hip', at: [68, 139], th: 90, sh: 180, torso: 1, near: { ua: 166, fa: 120 } },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [20, 30, 160, 160],
    thumb: [30, 50, 140, 140],
  },
} satisfies Record<string, Pattern>;
