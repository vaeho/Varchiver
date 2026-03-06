ALTER TABLE `assets` ADD `origin_type` text DEFAULT 'source' NOT NULL;
--> statement-breakpoint
ALTER TABLE `assets` ADD `source_asset_id` text REFERENCES `assets`(`id`) ON DELETE cascade;
--> statement-breakpoint
ALTER TABLE `assets` ADD `clip_id` text REFERENCES `clips`(`id`) ON DELETE cascade;
--> statement-breakpoint
ALTER TABLE `assets` ADD `start_ms` real;
--> statement-breakpoint
ALTER TABLE `assets` ADD `end_ms` real;
--> statement-breakpoint
ALTER TABLE `assets` ADD `audio_mode` text DEFAULT 'inherit' NOT NULL;
--> statement-breakpoint
ALTER TABLE `assets` ADD `crop_region` text;
--> statement-breakpoint
ALTER TABLE `assets` ADD `zoom_preset` text;
--> statement-breakpoint
ALTER TABLE `assets` ADD `marked_for_export` integer DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE `assets` ADD `marked_for_upload` integer DEFAULT false NOT NULL;
--> statement-breakpoint
DROP INDEX IF EXISTS `idx_assets_trip_source_unique`;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `idx_assets_trip_source_unique` ON `assets` (`trip_id`, `source_path`) WHERE `origin_type` = 'source';
