// Catalog exercises worked one arm or one leg at a time (DR-0040). Their sets log reps per side.
//
// Curated by hand: a name says "Single Arm" for many of them, but lunges, split squats, step-ups,
// concentration curls and the one-arm dumbbell row are unilateral without saying so. Two-arm kickbacks
// and alternating curls stay out: both sides move in the same set.
//
// Migration 0030_unilateral.sql backfills the flag on databases seeded before it existed with the
// same list; tests/db/catalog.test.ts keeps both in sync.

export const UNILATERAL: readonly string[] = [
  // Chest
  'Single Arm Cable Crossover',
  'Single Arm Dumbbell Bench Press',
  // Back
  'Dumbbell Row',
  'Single Arm Lat Pulldown',
  'Single Arm Cable Row',
  'Single Arm Band Row',
  // Shoulders
  'Cable Lateral Raise',
  'Single Arm Dumbbell Shoulder Press',
  // Arms
  'Concentration Curl',
  'Single Arm Cable Curl',
  'Single Arm Overhead Dumbbell Extension',
  'Single Arm Cable Pushdown',
  'Cable Tricep Kickback',
  // Core
  'Pallof Press',
  'Turkish Get Up',
  // Legs
  'Bulgarian Squat',
  'Lunges',
  'Walking Lunge',
  'Reverse Lunge',
  'Barbell Lunge',
  'Lateral Lunge',
  'Curtsy Lunge',
  'Split Squat',
  'Smith Machine Split Squat',
  'Pistol Squat',
  'Step Up',
  'Single Leg Press',
  'Single Leg Extension',
  'Single Leg Romanian Deadlift',
  'Single Leg Calf Raise',
  // Glutes
  'Cable Kickback',
  'Glute Kickback Machine',
  'Single Leg Glute Bridge',
  'Single Leg Hip Thrust',
  'Fire Hydrant',
  'Single Arm Kettlebell Swing',
];
