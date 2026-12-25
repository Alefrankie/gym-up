-- Time of a set, in seconds, for exercises done by time such as a plank or a treadmill (DR-0016). Null: counted in reps.
ALTER TABLE `workout_entries` ADD COLUMN `duration_seconds` integer;
