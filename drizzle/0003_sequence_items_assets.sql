PRAGMA foreign_keys=OFF;
--> statement-breakpoint
CREATE TABLE `sequence_items_new` (
  `id` text PRIMARY KEY NOT NULL,
  `sequence_id` text NOT NULL REFERENCES `sequences`(`id`) ON DELETE cascade,
  `clip_id` text REFERENCES `clips`(`id`) ON DELETE cascade,
  `asset_id` text REFERENCES `assets`(`id`) ON DELETE cascade,
  `order_index` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `sequence_items_new` (`id`, `sequence_id`, `clip_id`, `order_index`)
SELECT `id`, `sequence_id`, `clip_id`, `order_index`
FROM `sequence_items`;
--> statement-breakpoint
DROP TABLE `sequence_items`;
--> statement-breakpoint
ALTER TABLE `sequence_items_new` RENAME TO `sequence_items`;
--> statement-breakpoint
PRAGMA foreign_keys=ON;
