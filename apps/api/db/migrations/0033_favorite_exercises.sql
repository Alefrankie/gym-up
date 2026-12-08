-- Exercises a profile starred; they lead the exercise picker (DR-0041). One row per profile and exercise.
CREATE TABLE `favorite_exercises` (
	`user_id` text NOT NULL REFERENCES `profiles`(`id`) ON DELETE cascade,
	`exercise_id` text NOT NULL REFERENCES `exercises`(`id`) ON DELETE cascade,
	`created_at` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`user_id`, `exercise_id`)
);
