-- Days a week asked for from a given Monday on (DR-0047); a week uses the latest row at or before it.
CREATE TABLE `week_goals` (
	`user_id` text NOT NULL REFERENCES `profiles`(`id`) ON DELETE cascade,
	`from_week` text NOT NULL,
	`goal` integer NOT NULL,
	PRIMARY KEY(`user_id`, `from_week`)
);
