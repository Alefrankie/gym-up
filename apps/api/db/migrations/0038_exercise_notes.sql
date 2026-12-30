-- Private per-user pinned note for an exercise (seat height, grip, pulley, cues).
CREATE TABLE `exercise_notes` (
	`user_id` text NOT NULL REFERENCES `profiles`(`id`) ON DELETE cascade,
	`exercise_id` text NOT NULL REFERENCES `exercises`(`id`) ON DELETE cascade,
	`note` text NOT NULL,
	`updated_at` integer NOT NULL DEFAULT 0,
	PRIMARY KEY(`user_id`, `exercise_id`)
);
