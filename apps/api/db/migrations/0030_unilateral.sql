-- Unilateral exercises and per-side reps (DR-0040). For a unilateral exercise `reps` is the left side and
-- `reps_right` the right side; NULL means a bilateral set or one logged before this column: no backfill.
ALTER TABLE `exercises` ADD `is_unilateral` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `workout_entries` ADD `reps_right` integer;
--> statement-breakpoint
-- Flag the system exercises already seeded; same list as db/catalog-unilateral.ts.
UPDATE `exercises` SET `is_unilateral` = 1 WHERE `owner_id` IS NULL AND `name` IN (
  'Single Arm Cable Crossover', 'Single Arm Dumbbell Bench Press', 'Dumbbell Row', 'Single Arm Lat Pulldown',
  'Single Arm Cable Row', 'Single Arm Band Row', 'Cable Lateral Raise', 'Single Arm Dumbbell Shoulder Press',
  'Concentration Curl', 'Single Arm Cable Curl', 'Single Arm Overhead Dumbbell Extension', 'Single Arm Cable Pushdown',
  'Cable Tricep Kickback', 'Pallof Press', 'Turkish Get Up', 'Bulgarian Squat', 'Lunges', 'Walking Lunge',
  'Reverse Lunge', 'Barbell Lunge', 'Lateral Lunge', 'Curtsy Lunge', 'Split Squat', 'Smith Machine Split Squat',
  'Pistol Squat', 'Step Up', 'Single Leg Press', 'Single Leg Extension', 'Single Leg Romanian Deadlift',
  'Single Leg Calf Raise', 'Cable Kickback', 'Glute Kickback Machine', 'Single Leg Glute Bridge',
  'Single Leg Hip Thrust', 'Fire Hydrant', 'Single Arm Kettlebell Swing'
);
