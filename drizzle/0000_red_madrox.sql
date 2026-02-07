CREATE TABLE `assets` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`kind` text DEFAULT 'raw' NOT NULL,
	`storage_mode` text DEFAULT 'reference' NOT NULL,
	`source_path` text NOT NULL,
	`managed_path` text,
	`duration_ms` real DEFAULT 0 NOT NULL,
	`width` integer DEFAULT 0 NOT NULL,
	`height` integer DEFAULT 0 NOT NULL,
	`fps` real DEFAULT 0 NOT NULL,
	`codec` text DEFAULT 'unknown' NOT NULL,
	`audio_codec` text,
	`bitrate` integer DEFAULT 0 NOT NULL,
	`file_size` integer DEFAULT 0 NOT NULL,
	`captured_at` text,
	`imported_at` text DEFAULT (datetime('now')) NOT NULL,
	`status` text DEFAULT 'ready' NOT NULL,
	`thumbnail_path` text,
	`proxy_path` text,
	`proxy_status` text DEFAULT 'none' NOT NULL,
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `clips` (
	`id` text PRIMARY KEY NOT NULL,
	`asset_id` text NOT NULL,
	`start_ms` real DEFAULT 0 NOT NULL,
	`end_ms` real NOT NULL,
	`playback_speed` real DEFAULT 1 NOT NULL,
	`audio_mode` text DEFAULT 'inherit' NOT NULL,
	`audio_mute_ranges` text,
	`crop_region` text,
	`zoom_preset` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `exports` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`source_type` text NOT NULL,
	`source_id` text NOT NULL,
	`preset_id` text DEFAULT 'balanced' NOT NULL,
	`output_path` text,
	`resolution` text,
	`video_codec` text,
	`audio_codec` text,
	`bitrate_kbps` integer,
	`fps` real,
	`container` text DEFAULT 'mp4',
	`status` text DEFAULT 'queued' NOT NULL,
	`progress` real DEFAULT 0,
	`error_message` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `sequence_items` (
	`id` text PRIMARY KEY NOT NULL,
	`sequence_id` text NOT NULL,
	`clip_id` text NOT NULL,
	`order_index` integer NOT NULL,
	FOREIGN KEY (`sequence_id`) REFERENCES `sequences`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`clip_id`) REFERENCES `clips`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `sequences` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`default_storage_mode` text DEFAULT 'reference' NOT NULL,
	`cleanup_prompt_mode` text DEFAULT 'ask_each_upload' NOT NULL,
	`cleanup_remembered_choice` integer,
	`playlist_auto_create_default` integer DEFAULT true NOT NULL,
	`playlist_name_format` text DEFAULT 'date_tripname' NOT NULL,
	`active_youtube_account_id` text,
	`default_description_template` text DEFAULT '' NOT NULL,
	`default_title_template` text DEFAULT 'date_clip_index' NOT NULL,
	`update_mode_preference` text DEFAULT 'notify_only' NOT NULL,
	`job_concurrency_default` integer DEFAULT 2 NOT NULL,
	`job_concurrency_fallback_enabled` integer DEFAULT true NOT NULL,
	`theme` text DEFAULT 'dark' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `trips` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`date` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	`youtube_playlist_id` text,
	`playlist_auto_enabled` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `upload_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`export_id` text NOT NULL,
	`provider` text DEFAULT 'youtube' NOT NULL,
	`visibility` text DEFAULT 'unlisted' NOT NULL,
	`title` text,
	`description` text DEFAULT '',
	`youtube_video_id` text,
	`youtube_playlist_id` text,
	`upload_session_url` text,
	`status` text DEFAULT 'queued' NOT NULL,
	`skip_reason` text,
	`retry_count` integer DEFAULT 0 NOT NULL,
	`error_code` text,
	`error_message` text,
	`keep_generated_file` integer DEFAULT true,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`export_id`) REFERENCES `exports`(`id`) ON UPDATE no action ON DELETE cascade
);
