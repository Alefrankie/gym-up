// Movement patterns for cardio, carries, Olympic lifts and stretches (DR-0041). Same conventions as movement.ts.
import type { Pattern } from '../movement';

export const CARDIO_PATTERNS = {
  run: {
    ground: 185,
    farToe: [11, 4],
    // A: near leg forward, near arm back; B: swapped. The loop A -> B -> A is one full stride pair.
    A: {
      anchor: 'hip', at: [98, 108], th: 148, sh: 188, torso: 10,
      near: { ua: 215, fa: 130 }, far: { ua: 150, fa: 62 }, farLeg: { th: 208, sh: 262 },
    },
    B: {
      anchor: 'hip', at: [98, 108], th: 208, sh: 262, torso: 10,
      near: { ua: 150, fa: 62 }, far: { ua: 215, fa: 130 }, farLeg: { th: 148, sh: 188 },
    },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [15, 15, 175, 175],
    thumb: [12, 25, 165, 165],
  },
  walk: {
    ground: 185,
    // Upright, short stride; the near hand may carry a weight (farmer's walk, suitcase carry).
    A: {
      anchor: 'hip', at: [100, 105], th: 162, sh: 172, torso: 2,
      near: { ua: 192, fa: 188 }, far: { ua: 168, fa: 160 }, farLeg: { th: 198, sh: 206 },
    },
    B: {
      anchor: 'hip', at: [100, 105], th: 198, sh: 206, torso: 2,
      near: { ua: 170, fa: 168 }, far: { ua: 192, fa: 196 }, farLeg: { th: 162, sh: 172 },
    },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [15, 10, 180, 180],
    thumb: [16, 21, 168, 168],
  },
  cycle: {
    ground: 185,
    elbowBend: 'down',
    // Seat post, handlebar post and the base of a stationary bike; the pedals turn under the hips.
    props: [
      [62, 104, 30, 7, 'pad'],
      [74, 111, 6, 68, 'post'],
      [146, 90, 14, 6, 'pad'],
      [150, 96, 6, 83, 'post'],
      [50, 179, 120, 6, 'pad'],
    ],
    A: {
      anchor: 'hip', at: [80, 98], th: 108, sh: 172, torso: 40,
      near: { ua: 0, fa: 0 }, hands: [150, 92], farLeg: { th: 158, sh: 176 },
    },
    B: {
      anchor: 'hip', at: [80, 98], th: 158, sh: 176, torso: 40,
      near: { ua: 0, fa: 0 }, hands: [150, 92], farLeg: { th: 108, sh: 172 },
    },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [20, 20, 170, 170],
    thumb: [29, 30, 162, 162],
  },
  rowing_machine: {
    ground: 185,
    kneeBend: 'up',
    elbowBend: 'back',
    pulley: [172, 150],
    // Rail, footplate and flywheel housing. Catch (knees up, arms long) to finish (legs long, handle at the ribs).
    props: [
      [20, 173, 150, 5, 'pad'],
      [30, 178, 5, 7, 'post'],
      [150, 178, 5, 7, 'post'],
      [160, 138, 24, 40, 'pad'],
    ],
    pads: [[[136, 176], [142, 154], 5]],
    A: {
      anchor: 'ik', at: [88, 160], legs: { near: [130, 166], far: [130, 166] }, torso: 22,
      near: { ua: 0, fa: 0 }, hands: [146, 138], toe: [6, -10],
    },
    B: {
      anchor: 'ik', at: [58, 160], legs: { near: [130, 166], far: [130, 166] }, torso: -22,
      near: { ua: 0, fa: 0 }, hands: [62, 128], toe: [6, -10],
    },
    hot: [
      { seg: 'torso', a: 0.3, b: 0.85, side: -1, off: 5, w: 12 },
      { seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 },
    ],
    box: [15, 40, 175, 175],
    thumb: [20, 70, 165, 165],
  },
  jump: {
    ground: 185,
    // Small dip, then up on the toes and off the floor a few pixels.
    A: { anchor: 'feet', at: [100, 178], sh: 16, th: -22, torso: 8, near: { ua: 172, fa: 130 }, toe: [12, 2.5] },
    B: { anchor: 'feet', at: [100, 168], sh: 0, th: 0, torso: 0, near: { ua: 175, fa: 140 }, toe: [6, 11] },
    hot: [{ seg: 'shin', a: 0.1, b: 0.6, side: 1, off: 1.5, w: 8 }],
    box: [20, 10, 175, 175],
    thumb: [14, 10, 179, 179],
  },
  burpee: {
    ground: 185,
    elbowBend: 'forward',
    // Deep squat with the hands on the floor, then stand and reach overhead.
    A: { anchor: 'feet', at: [96, 178], sh: 40, th: -95, torso: 70, near: { ua: 0, fa: 0 }, hands: [138, 181] },
    B: { anchor: 'feet', at: [96, 178], sh: 0, th: 0, torso: 0, near: { ua: 0, fa: 0 }, hands: [100, 2] },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [5, -12, 205, 205],
    thumb: [0, -10, 196, 196],
  },
  power_clean: {
    ground: 185,
    liftFirst: true,
    elbowBend: 'forward',
    // Bar at mid-shin in a hinge, pulled and caught in the front rack (front_squat's elbows-high rack).
    A: { anchor: 'feet', at: [96, 178], sh: 25, th: -70, torso: 55, near: { ua: 0, fa: 0 }, hands: [117, 156] },
    B: { anchor: 'feet', at: [96, 178], sh: 8, th: -10, torso: 2, near: { ua: 0, fa: 0 }, hands: [110, 58] },
    hot: [
      { seg: 'torso', a: -0.08, b: 0.2, side: -1, off: 5.5, w: 12 },
      { seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 },
    ],
    box: [10, 10, 180, 180],
    thumb: [15, 19, 171, 171],
  },
  sled_push: {
    ground: 185,
    elbowBend: 'down',
    farToe: [10, 7],
    // Leaning into the sled handles, legs driving in a long stride.
    props: [
      [153, 88, 6, 72, 'post'],
      [136, 158, 56, 27, 'pad'],
    ],
    A: {
      anchor: 'hip', at: [80, 106], th: 145, sh: 192, torso: 50,
      near: { ua: 0, fa: 0 }, hands: [156, 88], farLeg: { th: 212, sh: 218 }, toe: [12, 2.5],
    },
    B: {
      anchor: 'hip', at: [80, 106], th: 212, sh: 218, torso: 50,
      near: { ua: 0, fa: 0 }, hands: [156, 88], farLeg: { th: 145, sh: 192 }, toe: [10, 7],
    },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [15, 20, 180, 180],
    thumb: [25, 45, 160, 160],
  },
  stretch_forward_fold: {
    ground: 185,
    elbowBend: 'forward',
    // Hinge over straight legs, hands sliding from the shins toward the toes.
    A: { anchor: 'feet', at: [100, 178], sh: 4, th: -6, torso: 100, near: { ua: 0, fa: 0 }, hands: [126, 156] },
    B: { anchor: 'feet', at: [100, 178], sh: 5, th: -12, torso: 140, near: { ua: 0, fa: 0 }, hands: [120, 181] },
    hot: [{ seg: 'thigh', a: 0.1, b: 0.85, side: 1, off: 2.2, w: 10 }],
    box: [20, 40, 160, 160],
    thumb: [40, 70, 130, 130],
  },
  stretch_kneeling_lunge: {
    ground: 185,
    // Near leg kneels (knee on the floor, foot behind); far leg is the front foot. Hips shift forward at B.
    A: {
      anchor: 'ik', at: [80, 138], legs: { near: [44, 178], far: [116, 178] }, torso: 0,
      near: { ua: 192, fa: 100 }, toe: [-11, 1],
    },
    B: {
      anchor: 'ik', at: [93, 140], legs: { near: [44, 178], far: [116, 178] }, torso: -6,
      near: { ua: 198, fa: 100 }, toe: [-11, 1],
    },
    hot: [{ seg: 'thigh', a: 0.12, b: 0.9, side: -1, off: 2.2, w: 10.5 }],
    box: [15, 30, 165, 165],
    thumb: [16, 57, 133, 133],
  },
  stretch_child_pose: {
    ground: 185,
    elbowBend: 'up',
    // Kneeling, hips on the heels, chest toward the floor and arms long on it; the reach grows at B.
    A: {
      anchor: 'hip', at: [76, 165], th: 108, sh: 268, torso: 88,
      near: { ua: 0, fa: 0 }, hands: [176, 180], toe: [-10, 2],
    },
    B: {
      anchor: 'hip', at: [74, 166], th: 108, sh: 268, torso: 92,
      near: { ua: 0, fa: 0 }, hands: [182, 181], toe: [-10, 2],
    },
    hot: [{ seg: 'torso', a: 0.3, b: 0.88, side: -1, off: 5, w: 12 }],
    box: [20, 50, 180, 180],
    thumb: [54, 99, 135, 135],
  },
} satisfies Record<string, Pattern>;
