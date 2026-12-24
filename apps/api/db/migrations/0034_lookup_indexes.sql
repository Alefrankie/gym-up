-- Every screen that reads sets, program days or progress photos scanned the whole table, every member's rows
-- included: opening the history read all the sets once per workout. These only speed up lookups; no data changes.
CREATE INDEX `workout_entries_workout_idx` ON `workout_entries` (`workout_id`, `exercise_id`, `set_number`, `drop_index`);--> statement-breakpoint
CREATE INDEX `routine_days_routine_idx` ON `routine_days` (`routine_id`, `day_number`);--> statement-breakpoint
CREATE INDEX `routine_exercises_day_idx` ON `routine_exercises` (`routine_day_id`, `exercise_order`);--> statement-breakpoint
CREATE INDEX `progress_photos_user_idx` ON `progress_photos` (`user_id`);
