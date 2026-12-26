ALTER TABLE `accounts` ADD `google_id` varchar(191);--> statement-breakpoint
ALTER TABLE `accounts` ADD CONSTRAINT `accounts_google` UNIQUE(`google_id`);