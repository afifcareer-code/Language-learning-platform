ALTER TABLE `accounts` ADD `google_id` text;--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_google` ON `accounts` (`google_id`);