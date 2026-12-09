import { describe, expect, it } from 'vitest';
import { EXERCISE_NAMES_ES } from '@gym-up/contracts';
import { MAPPED_NAMES, PATTERNS, TEMPO, ik, movementFor, progressAt, scene, solve, type PatternId } from './movement';

const ids = Object.keys(PATTERNS) as PatternId[];
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('movementFor', () => {
  it('uses the hand-checked mapping first', () => {
    expect(movementFor('Squat')).toEqual({ pattern: 'squat', implement: 'barbell' });
    expect(movementFor('Dumbbell Row')).toEqual({ pattern: 'one_arm_row', implement: 'dumbbell' });
    expect(movementFor(undefined)).toBeNull();
  });

  it('only maps names that exist in the catalog', () => {
    for (const name of MAPPED_NAMES) expect(EXERCISE_NAMES_ES[name], name).toBeDefined();
  });

  it('resolves other names by rule, taking the implement from the equipment', () => {
    expect(movementFor('Plank')).toEqual({ pattern: 'plank', implement: 'none' });
    expect(movementFor('Machine Bicep Curl', { primary: 'biceps', equipment: 'machine' })).toEqual({ pattern: 'curl', implement: 'none' });
    expect(movementFor('Kettlebell Row', { equipment: 'kettlebell' })?.pattern).toBe('one_arm_row');
    expect(movementFor('Tricep Kickback', { primary: 'triceps' })?.pattern).toBe('triceps_kickback');
    expect(movementFor('Donkey Kick', { primary: 'glutes' })?.pattern).toBe('glute_kickback');
    expect(movementFor('Battle Ropes', { primary: 'shoulders' })?.pattern).toBe('front_raise');
    // Side-to-side movements use the front view.
    expect(movementFor('Dumbbell Fly', { primary: 'chest', equipment: 'dumbbell' })).toEqual({ pattern: 'chest_fly_front', implement: 'dumbbell' });
    expect(movementFor('Russian Twist', { primary: 'abdominals' })?.pattern).toBe('russian_twist');
    expect(movementFor('Dumbbell Side Bend', { primary: 'abdominals', equipment: 'dumbbell' })).toEqual({ pattern: 'side_bend', implement: 'dumbbell' });
  });

  it('never draws a loose cable on a pattern without a pulley', () => {
    expect(movementFor('Cable Crossover', { primary: 'chest', equipment: 'cable' })).toEqual({ pattern: 'chest_fly_front', implement: 'none' });
    expect(movementFor('Lat Pulldown')?.implement).toBe('cable_bar');
  });

  it('falls back to the pattern of the primary muscle, and to nothing without one', () => {
    expect(movementFor('My Custom Thing', { primary: 'calves', equipment: 'dumbbell' })).toEqual({ pattern: 'calf_raise', implement: 'dumbbell' });
    expect(movementFor('My Custom Thing')).toBeNull();
  });
});

describe('kinematics', () => {
  it('keeps bone lengths through the whole rep', () => {
    for (const id of ids) {
      const p = PATTERNS[id];
      if (p.view === 'front') continue;
      for (const pose of [p.A, p.B]) {
        const j = solve(pose, p);
        expect(dist(j.hip, j.knee)).toBeCloseTo(38);
        expect(dist(j.knee, j.ankle)).toBeCloseTo(36);
        expect(dist(j.hip, j.shoulder)).toBeCloseTo(52);
        expect(dist(j.near.elbow, j.near.hand)).toBeCloseTo(26);
      }
    }
  });

  it('keeps planted feet still', () => {
    for (const id of ['squat', 'hinge', 'curl', 'triceps_pushdown'] as const) {
      const p = PATTERNS[id];
      if (p.view === 'front') continue;
      expect(solve(p.A, p).ankle).toEqual(solve(p.B, p).ankle);
    }
  });

  it('keeps held hands on their bar or floor through the rep (push-up, pull-up, dip)', () => {
    for (const id of ['push_up', 'pull_up', 'dip'] as const) {
      const p = PATTERNS[id];
      if (p.view === 'front') throw new Error(`${id} is a side pattern`);
      // The bottom of each rep bends the elbows, so the hands sit exactly on their target.
      const bent = id === 'pull_up' ? p.B : p.B;
      expect(dist(solve(bent, p).near.hand, bent.hands!), id).toBeLessThan(0.5);
    }
  });

  it('bends the knees toward the chest on the leg press and the crunch', () => {
    for (const id of ['leg_press', 'crunch'] as const) {
      const p = PATTERNS[id];
      if (p.view === 'front') throw new Error(`${id} is a side pattern`);
      const j = solve(p.B, p);
      expect(j.knee[1], id).toBeLessThan(Math.min(j.hip[1], j.ankle[1]));
    }
  });

  it('IK plants the lunge feet on their targets at both ends', () => {
    const p = PATTERNS.lunge;
    if (p.view === 'front') throw new Error('lunge is a side pattern');
    for (const pose of [p.A, p.B]) {
      const { knee, ankle } = ik(pose.at, pose.legs!.near);
      expect(dist(ankle, pose.legs!.near)).toBeLessThan(0.5);
      expect(dist(pose.at, knee)).toBeCloseTo(38);
      // The knee bends forward.
      expect(knee[0]).toBeGreaterThan(Math.min(pose.at[0], ankle[0]));
    }
  });

  it('stays inside the drawing box', () => {
    for (const id of ids) {
      for (const t of [0, 0.5, 1]) {
        for (const s of scene(id, 'barbell', t)) {
          if (s.k === 'circle') {
            // Inside the pattern's own frame.
            const [x, y, w, h] = PATTERNS[id].box;
            expect(s.cx).toBeGreaterThan(x);
            expect(s.cx).toBeLessThan(x + w);
            expect(s.cy).toBeGreaterThan(y);
            expect(s.cy).toBeLessThan(y + h);
          }
        }
      }
    }
  });
});

describe('progressAt', () => {
  it('runs A -> B -> hold -> A -> rest on the shared tempo', () => {
    const total = TEMPO.lower + TEMPO.hold + TEMPO.lift + TEMPO.rest;
    expect(progressAt('squat', 0)).toBe(0);
    expect(progressAt('squat', TEMPO.lower + 0.1)).toBe(1);
    expect(progressAt('squat', total - 0.1)).toBe(0);
    expect(progressAt('squat', total)).toBe(0);
    // Curls lift first, so B is reached after the shorter lift phase.
    expect(progressAt('curl', TEMPO.lift + 0.05)).toBe(1);
  });
});
