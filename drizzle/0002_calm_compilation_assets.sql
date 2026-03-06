ALTER TABLE `assets` ADD `name` text;
--> statement-breakpoint
ALTER TABLE `sequences` ADD `asset_id` text REFERENCES `assets`(`id`) ON DELETE cascade;
