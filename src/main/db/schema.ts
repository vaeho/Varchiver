// Database schema using Drizzle ORM for SQLite
// E1-S1.0-T07 (connection setup) + E1-S1.1-T02 (full schema)

import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

// Trip: top-level organizational unit
export const trips = sqliteTable('trips', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  date: text('date'), // ISO date string
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`(datetime('now'))`),
  youtubePlaylistId: text('youtube_playlist_id'),
  playlistAutoEnabled: integer('playlist_auto_enabled', { mode: 'boolean' })
    .notNull()
    .default(true),
})

// Asset: imported media file
export const assets = sqliteTable('assets', {
  id: text('id').primaryKey(),
  tripId: text('trip_id')
    .notNull()
    .references(() => trips.id, { onDelete: 'cascade' }),
  name: text('name'),
  originType: text('origin_type', { enum: ['source', 'clip', 'compilation'] })
    .notNull()
    .default('source'),
  kind: text('kind', { enum: ['raw', 'highlight'] })
    .notNull()
    .default('raw'),
  sourceAssetId: text('source_asset_id'),
  clipId: text('clip_id'),
  storageMode: text('storage_mode', { enum: ['reference', 'managed_copy'] })
    .notNull()
    .default('reference'),
  sourcePath: text('source_path').notNull(),
  managedPath: text('managed_path'),
  durationMs: real('duration_ms').notNull().default(0),
  width: integer('width').notNull().default(0),
  height: integer('height').notNull().default(0),
  fps: real('fps').notNull().default(0),
  codec: text('codec').notNull().default('unknown'),
  audioCodec: text('audio_codec'),
  bitrate: integer('bitrate').notNull().default(0),
  fileSize: integer('file_size').notNull().default(0),
  capturedAt: text('captured_at'),
  importedAt: text('imported_at')
    .notNull()
    .default(sql`(datetime('now'))`),
  status: text('status', { enum: ['ready', 'missing', 'processing', 'error'] })
    .notNull()
    .default('ready'),
  thumbnailPath: text('thumbnail_path'),
  proxyPath: text('proxy_path'),
  proxyStatus: text('proxy_status', { enum: ['none', 'generating', 'ready', 'error'] })
    .notNull()
    .default('none'),
  startMs: real('start_ms'),
  endMs: real('end_ms'),
  audioMode: text('audio_mode', { enum: ['inherit', 'mute', 'custom'] })
    .notNull()
    .default('inherit'),
  cropRegion: text('crop_region'),
  zoomPreset: text('zoom_preset'),
  markedForExport: integer('marked_for_export', { mode: 'boolean' })
    .notNull()
    .default(false),
  markedForUpload: integer('marked_for_upload', { mode: 'boolean' })
    .notNull()
    .default(false),
})

// Clip: non-destructive edit reference to an asset
export const clips = sqliteTable('clips', {
  id: text('id').primaryKey(),
  assetId: text('asset_id')
    .notNull()
    .references(() => assets.id, { onDelete: 'cascade' }),
  startMs: real('start_ms').notNull().default(0),
  endMs: real('end_ms').notNull(),
  playbackSpeed: real('playback_speed').notNull().default(1.0),
  audioMode: text('audio_mode', { enum: ['inherit', 'mute', 'custom'] })
    .notNull()
    .default('inherit'),
  audioMuteRanges: text('audio_mute_ranges'), // JSON array of {start, end}
  cropRegion: text('crop_region'), // JSON {x, y, width, height}
  zoomPreset: text('zoom_preset'), // e.g. "none", "1.5x", "2x"
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
})

// Sequence: ordered collection of clips for merge export
export const sequences = sqliteTable('sequences', {
  id: text('id').primaryKey(),
  tripId: text('trip_id')
    .notNull()
    .references(() => trips.id, { onDelete: 'cascade' }),
  assetId: text('asset_id')
    .references(() => assets.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
})

// SequenceItem: ordered reference within a sequence
export const sequenceItems = sqliteTable('sequence_items', {
  id: text('id').primaryKey(),
  sequenceId: text('sequence_id')
    .notNull()
    .references(() => sequences.id, { onDelete: 'cascade' }),
  clipId: text('clip_id')
    .references(() => clips.id, { onDelete: 'cascade' }),
  assetId: text('asset_id')
    .references(() => assets.id, { onDelete: 'cascade' }),
  orderIndex: integer('order_index').notNull(),
})

// Export: transcode job record
export const exports_ = sqliteTable('exports', {
  id: text('id').primaryKey(),
  tripId: text('trip_id')
    .notNull()
    .references(() => trips.id, { onDelete: 'cascade' }),
  sourceType: text('source_type', { enum: ['clip', 'asset', 'sequence'] }).notNull(),
  sourceId: text('source_id').notNull(),
  presetId: text('preset_id', { enum: ['high', 'balanced', 'smaller', 'advanced_custom', 'source_original'] })
    .notNull()
    .default('balanced'),
  outputPath: text('output_path'),
  resolution: text('resolution'),
  videoCodec: text('video_codec'),
  audioCodec: text('audio_codec'),
  bitrateKbps: integer('bitrate_kbps'),
  fps: real('fps'),
  container: text('container').default('mp4'),
  status: text('status', { enum: ['queued', 'running', 'success', 'failed'] })
    .notNull()
    .default('queued'),
  progress: real('progress').default(0),
  errorMessage: text('error_message'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
})

// UploadJob: YouTube upload job
export const uploadJobs = sqliteTable('upload_jobs', {
  id: text('id').primaryKey(),
  exportId: text('export_id')
    .notNull()
    .references(() => exports_.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull().default('youtube'),
  visibility: text('visibility', { enum: ['unlisted', 'private', 'public'] })
    .notNull()
    .default('unlisted'),
  title: text('title'),
  description: text('description').default(''),
  youtubeVideoId: text('youtube_video_id'),
  youtubePlaylistId: text('youtube_playlist_id'),
  uploadSessionUrl: text('upload_session_url'),
  status: text('status', {
    enum: ['queued', 'running', 'success', 'failed', 'paused', 'skipped'],
  })
    .notNull()
    .default('queued'),
  skipReason: text('skip_reason'),
  retryCount: integer('retry_count').notNull().default(0),
  errorCode: text('error_code'),
  errorMessage: text('error_message'),
  keepGeneratedFile: integer('keep_generated_file', { mode: 'boolean' }).default(true),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
})

// Settings: app-level configuration (single row)
export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey().default(1),
  defaultStorageMode: text('default_storage_mode', { enum: ['reference', 'managed_copy'] })
    .notNull()
    .default('reference'),
  cleanupPromptMode: text('cleanup_prompt_mode', {
    enum: ['ask_each_upload', 'always_keep', 'always_remove'],
  })
    .notNull()
    .default('ask_each_upload'),
  cleanupRememberedChoice: integer('cleanup_remembered_choice', { mode: 'boolean' }),
  playlistAutoCreateDefault: integer('playlist_auto_create_default', { mode: 'boolean' })
    .notNull()
    .default(true),
  playlistNameFormat: text('playlist_name_format')
    .notNull()
    .default('date_tripname'),
  activeYoutubeAccountId: text('active_youtube_account_id'),
  defaultDescriptionTemplate: text('default_description_template').notNull().default(''),
  defaultTitleTemplate: text('default_title_template').notNull().default('date_clip_index'),
  updateModePreference: text('update_mode_preference', {
    enum: ['notify_only', 'background_download_prompt'],
  })
    .notNull()
    .default('notify_only'),
  jobConcurrencyDefault: integer('job_concurrency_default').notNull().default(2),
  jobConcurrencyFallbackEnabled: integer('job_concurrency_fallback_enabled', { mode: 'boolean' })
    .notNull()
    .default(true),
  theme: text('theme', { enum: ['dark', 'light', 'system'] })
    .notNull()
    .default('dark'),
})
