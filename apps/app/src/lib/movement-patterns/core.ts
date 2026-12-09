// Movement patterns for abdominals, lower back and floor work (DR-0041). Same conventions as movement.ts.
import type { Pattern } from '../movement';

export const CORE_PATTERNS = {
  // Forearm plank: a straight line from the toes, elbows under the shoulders. B braces the hips up a hair.
  plank: {
    ground: 185,
    elbowBend: 'down',
    A: { anchor: 'feet', at: [22, 176], sh: 79, th: 79, torso: 79, near: { ua: 0, fa: 0 }, hands: [170, 181], toe: [3, 8] },
    B: { anchor: 'feet', at: [22, 176], sh: 80, th: 75, torso: 81.3, near: { ua: 0, fa: 0 }, hands: [170, 181], toe: [3, 8] },
    hot: [{ seg: 'torso', a: 0.12, b: 0.6, side: 1, off: 6, w: 12 }],
    box: [10, 72, 180, 180],
    thumb: [16, 76, 174, 174],
  },
  // Side plank on the near forearm, top arm to the ceiling; the hips dip (A) and lift back in line (B).
  side_plank: {
    ground: 185,
    liftFirst: true,
    A: { anchor: 'feet', at: [22, 176], sh: 85, th: 85, torso: 70.6, near: { ua: 180, fa: 90 }, far: { ua: 4, fa: 2 }, toe: [3, 8] },
    B: { anchor: 'feet', at: [22, 176], sh: 79, th: 79, torso: 79, near: { ua: 180, fa: 90 }, far: { ua: 4, fa: 2 }, toe: [3, 8] },
    hot: [{ seg: 'torso', a: 0.12, b: 0.6, side: 1, off: 6, w: 12 }],
    box: [10, 60, 180, 180],
    thumb: [16, 63, 174, 174],
  },
  // Dead hang from the bar; straight legs swing from hanging down (A) to level with the hips (B).
  hanging_leg_raise: {
    ground: 200,
    liftFirst: true,
    elbowBend: 'forward',
    extras: ['bar'],
    A: { anchor: 'hip', at: [100, 110], th: 180, sh: 180, torso: 0, near: { ua: 0, fa: 0 }, hands: [100, 8], toe: [10, 5] },
    B: { anchor: 'hip', at: [96, 112], th: 90, sh: 90, torso: 6, near: { ua: 0, fa: 0 }, hands: [100, 8], toe: [3, -10] },
    hot: [{ seg: 'torso', a: 0.12, b: 0.6, side: 1, off: 6, w: 12 }],
    box: [6, 0, 196, 196],
    thumb: [36, 0, 146, 146],
  },
  // On the back, head to the left: straight legs from the floor to vertical, hands pressing the floor.
  lying_leg_raise: {
    ground: 184,
    liftFirst: true,
    elbowBend: 'down',
    A: { anchor: 'hip', at: [100, 171], th: 92, sh: 92, torso: -90, near: { ua: 0, fa: 0 }, hands: [100, 178], toe: [-1, -11] },
    B: { anchor: 'hip', at: [100, 171], th: 0, sh: 0, torso: -90, near: { ua: 0, fa: 0 }, hands: [100, 178], toe: [-11, 1] },
    hot: [{ seg: 'torso', a: 0.12, b: 0.6, side: 1, off: 6, w: 12 }],
    box: [16, 55, 172, 172],
    thumb: [18, 86, 104, 104],
  },
  // Front view, seated with the knees up: the torso turns side to side and the joined hands touch down beside
  // each hip. A twist happens across the body, so the side view could not show it.
  russian_twist: {
    view: 'front',
    legs: 'seated',
    hot: 'obliques',
    hold: 'joined',
    ground: 162,
    A: { ua: 0, fa: 0, tilt: -14, hands: [70, 142] },
    B: { ua: 0, fa: 0, tilt: 14, hands: [130, 142] },
    box: [30, 52, 140, 140],
    thumb: [38, 62, 124, 124],
  },
  // Front view, standing with a weight in the near hand: the torso bends toward it and back past centre.
  side_bend: {
    view: 'front',
    hot: 'obliques',
    hold: 'near',
    ground: 185,
    A: { ua: 180, fa: 180, tilt: -6, left: { ua: 150, fa: 240 } },
    B: { ua: 180, fa: 180, tilt: 16, left: { ua: 150, fa: 240 } },
    box: [5, 10, 190, 190],
    thumb: [25, 15, 160, 160],
  },
  // Kneeling, hands on the wheel: rolls out until the body is long and low (B), then back.
  ab_rollout: {
    ground: 185,
    kneeBend: 'down',
    A: { anchor: 'ik', at: [56.6, 142.6], legs: { near: [14, 180], far: [14, 180] }, torso: 62, near: { ua: 0, fa: 0 }, hands: [106, 170], toe: [-10, 1] },
    B: { anchor: 'ik', at: [82.2, 159.9], legs: { near: [14, 180], far: [14, 180] }, torso: 84, near: { ua: 0, fa: 0 }, hands: [180, 170], toe: [-10, 1] },
    hot: [{ seg: 'torso', a: 0.12, b: 0.6, side: 1, off: 6, w: 12 }],
    box: [0, 43, 200, 200],
    thumb: [0, 65, 200, 200],
  },
  // Push-up top; the near knee drives to the chest while the far leg stays back.
  mountain_climber: {
    ground: 185,
    elbowBend: 'up',
    kneeBend: 'forward',
    farToe: [3, 8],
    A: { anchor: 'ik', at: [97.6, 143.9], legs: { near: [30, 174], far: [30, 174] }, torso: 66, near: { ua: 0, fa: 0 }, hands: [150, 180], toe: [3, 8] },
    B: { anchor: 'ik', at: [97.6, 139], legs: { near: [98, 161], far: [32, 173] }, torso: 66, near: { ua: 0, fa: 0 }, hands: [150, 180], toe: [4, 8] },
    hot: [{ seg: 'torso', a: 0.12, b: 0.6, side: 1, off: 6, w: 12 }],
    box: [15, 55, 170, 170],
    thumb: [20, 70, 150, 150],
  },
  // 45-degree hyperextension: hips on the pad, ankles under the roller; the torso folds down (A) and rises in line (B).
  back_extension: {
    ground: 185,
    armRel: true,
    extras: ['roller'],
    pads: [[[88.9, 136.6], [110.1, 115.4], 9], [[30, 168], [62, 168], 5], [[30, 183], [104, 183], 4]],
    props: [[95, 130, 5, 53, 'post'], [42, 170, 5, 13, 'post']],
    A: { anchor: 'feet', at: [40, 160], sh: 45, th: 45, torso: 150, near: { ua: 160, fa: 20 } },
    B: { anchor: 'feet', at: [40, 160], sh: 45, th: 45, torso: 45, near: { ua: 160, fa: 20 } },
    hot: [{ seg: 'torso', a: -0.06, b: 0.25, side: -1, off: 5.5, w: 12 }],
    box: [15, 25, 170, 170],
    thumb: [22, 45, 145, 145],
  },
  // Face down, head to the right: arms and legs lift off the floor together.
  superman: {
    ground: 184,
    liftFirst: true,
    A: { anchor: 'hip', at: [88, 171], th: 270, sh: 270, torso: 90, near: { ua: 94, fa: 90 }, toe: [-10, 3] },
    B: { anchor: 'hip', at: [88, 171], th: 288, sh: 291, torso: 70, near: { ua: 50, fa: 52 }, toe: [-10, -2] },
    hot: [{ seg: 'torso', a: -0.06, b: 0.25, side: -1, off: 5.5, w: 12 }],
    box: [-2, 60, 202, 202],
    thumb: [0, 65, 190, 190],
  },
  // On the back, arms up and knees 90/90: the near leg reaches out long while the far arm goes overhead.
  dead_bug: {
    ground: 184,
    A: {
      anchor: 'hip', at: [108, 171], th: 0, sh: 90, torso: -90,
      near: { ua: 0, fa: 0 }, far: { ua: -3, fa: -3 }, farLeg: { th: 3, sh: 92 }, toe: [1, -11],
    },
    B: {
      anchor: 'hip', at: [108, 171], th: 75, sh: 77, torso: -90,
      near: { ua: 0, fa: 0 }, far: { ua: -45, fa: -45 }, farLeg: { th: 3, sh: 92 }, toe: [-2, -10],
    },
    hot: [{ seg: 'torso', a: 0.12, b: 0.6, side: 1, off: 6, w: 12 }],
    box: [8, 30, 180, 180],
    thumb: [8, 62, 178, 178],
  },
} satisfies Record<string, Pattern>;
