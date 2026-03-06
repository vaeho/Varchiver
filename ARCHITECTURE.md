# ARCHITECTURE

## Current Decision State
- Single-operator, multi-source local ingest is locked for MVP.
- YouTube-first upload/hosting with default `Unlisted` is locked.
- Storage mode is app-level setting (default reference-in-place), not a required per-import decision.
- Upload queue behavior for missing references is skip-and-report.
- Heavy workloads run in a separate local worker process.
- Default queue concurrency is 2 with automatic fallback to 1 on instability.
- Three presets + advanced controls are required for export UX.
- `High` is quality-priority at 45 Mbps (4K source), `Balanced` keeps 4K at 24 Mbps, and `Smaller/Faster` defaults to 1080p at 12 Mbps.
- Codec/fps defaults are preset-specific (H.265 + preserve fps for High/Balanced; H.264 + capped 60 fps for Smaller/Faster).
- Preset container default is MP4.
- Advanced-edit MVP cut is locked to static crop/reframe, simple zoom presets, and whole-clip mute; range mute may defer to v1 if reliability risk appears.
- Post-beta first public phase remains GitHub releases plus landing page distribution; broader channels are a later strategic revisit.

## Technology Stack (Chosen)
- Desktop runtime: Electron + TypeScript.
- Packaging: electron-builder.
- Renderer UI: React + TypeScript (Vite build pipeline).
- Local database: SQLite.
- ORM/query layer: Drizzle ORM.
- Media tooling: bundled FFmpeg + FFprobe binaries.
- Job orchestration: persistent local queue in an Electron utility-process worker, backed by SQLite.
- IPC model: typed RPC contract between main process and worker.
- CI/CD and release automation: GitHub Actions + GitHub Releases.
- Diagnostics in MVP: local logs + in-app export (no remote telemetry by default).

## UI Architecture (Chosen)
- Visual direction: clean cinematic / pro media tool.
- Density: visual-first/minimal default.
- Shell layout: three-pane (`Library | Canvas | Inspector`) with timeline in center workspace.
- Theme model: dark default + full light-theme parity.
- Motion policy: intentional, polished state transitions for navigation, media actions, queue progress, and panel interactions.
- Quality bar: production-grade UX polish is required in MVP, not a post-MVP pass.

## High-Level System Design Options (evaluated)

### Option A: Reference-Only
Pros:
- Lowest disk overhead.
- Fastest import.

Cons:
- Fragile when source files move.

### Option B: Managed-Copy-Only
Pros:
- Strong portability and data resilience.

Cons:
- High disk usage and slower ingest.

### Option C: Hybrid by Global Setting (Chosen)
Pros:
- User sets preference once and changes only when needed.
- Supports both low-storage and safer-copy workflows.

Cons:
- More state management and testing complexity.

## Recommended Approach (Chosen)
- Implement global storage preference in settings:
  - default `reference`
  - optional `managed_copy`
- Track asset path status and relink support for reference mode.
- Keep import UI simple (no mandatory mode prompt every batch).

## Data Model (Draft)

### Trip
- `id`
- `name`
- `date`
- `created_at`
- `youtube_playlist_id` (nullable)
- `playlist_auto_enabled` (default true)

### Asset
- `id`
- `trip_id`
- `kind` (`raw`, `highlight`)
- `storage_mode` (`reference`, `managed_copy`)
- `source_path`
- `managed_path` (nullable)
- `duration_ms`
- `width`
- `height`
- `fps`
- `codec`
- `captured_at` (nullable)
- `imported_at`
- `status` (`ready`, `missing`, `processing`, `error`)

### Clip
- `id`
- `asset_id`
- `start_ms`
- `end_ms`
- `playback_speed` (default 1.0, v1+)
- `audio_mode` (`inherit`, `mute`, `custom`)
- `audio_mute_ranges` (nullable)
- `crop_region` (nullable)
- `zoom_preset` (nullable)

### Compilation (stored in `sequences` during RC1)
- `id`
- `trip_id`
- `asset_id`
- `name`

### CompilationItem
- `id`
- `sequence_id`
- `clip_id`
- `order_index`

### Export
- `id`
- `trip_id`
- `source_type` (`clip`, `asset`, `sequence`)
- `source_id`
- `preset_id` (`high`, `balanced`, `smaller`, `advanced_custom`)
- `output_path`
- `resolution`
- `video_codec`
- `audio_codec`
- `bitrate_mode`
- `status` (`queued`, `running`, `success`, `failed`)
- `created_at`

### UploadJob
- `id`
- `export_id`
- `provider` (`youtube`)
- `visibility` (`unlisted` default)
- `youtube_video_id` (nullable)
- `youtube_playlist_id` (nullable)
- `upload_session_url` (nullable)
- `status` (`queued`, `running`, `success`, `failed`, `paused`, `skipped`)
- `skip_reason` (nullable)
- `retry_count`
- `error_code` (nullable)
- `keep_generated_file` (boolean from preflight choice)
- `created_at`

### Settings
- `id`
- `default_storage_mode` (`reference` default)
- `cleanup_prompt_mode` (`ask_each_upload` default)
- `cleanup_remembered_choice` (nullable bool)
- `playlist_auto_create_default` (true)
- `playlist_name_format` (`date_tripname` default, date fallback)
- `active_youtube_account_id` (single-account MVP)
- `default_description_template` (empty string default)
- `default_title_template` (`date_clip_index` default)
- `update_mode_preference` (`notify_only` or `background_download_prompt`)
- `job_concurrency_default` (2)
- `job_concurrency_fallback_enabled` (true)

## Processing Pipeline

1. Import
- Read global storage mode from settings.
- Discover media from selected source paths.
- Extract metadata and create assets.
- If `managed_copy`, copy files into library; else link to source paths.

2. Integrity and browsing
- Generate thumbnails.
- Continuously validate referenced paths and mark missing items.
- Provide relink tooling.
- Generate proxies lazily on first preview access.

3. Edit graph
- Persist non-destructive edit instructions (core edits always stable path).
- Advanced edits execute via isolated modules.
- MVP advanced behavior:
  - crop = static region
  - zoom = simple preset
  - audio = whole-clip mute (range mute optional only if stable enough for MVP)
- Speed editing is deferred to v1.

4. Export/transcode
- User picks one of three presets or advanced custom controls.
- UI displays preset implications (resolution target, codec, relative size/speed).
- Preset defaults:
  - `High` favors quality at 45 Mbps for 4K input
  - `Balanced` keeps 4K at 24 Mbps for 4K input
  - `Smaller/Faster` favors speed/size, defaults to 1080p at 12 Mbps for 4K input
  - codec: High/Balanced = H.265, Smaller/Faster = H.264
  - fps: High/Balanced = preserve, Smaller/Faster = capped at 60
  - container: MP4
  - if H.265 unavailable, fallback automatically to H.264 with same preset intent
- Advanced controls include resolution, bitrate, fps, and codec.
- Export artifact produced and tracked.

5. Upload preflight
- Auto-fill metadata with editable fields.
- Description defaults empty.
- Prompt cleanup choice (keep/remove generated file), optional remember.

6. Upload queue
- One job per output.
- Queue execution happens in utility-process worker.
- Default scheduler runs up to 2 concurrent jobs.
- On repeated instability/failures, scheduler falls back to 1 concurrent job.
- Use resumable sessions with retry.
- If source/reference missing at runtime, mark job skipped, continue queue.
- Auto-create/add to trip playlist (if enabled).

7. Completion and cleanup
- Return video/playlist links with:
  - quick summary
  - detailed report (success/failed/skipped with retry-all and retry-selected actions)
- Cleanup generated files only when upload succeeds and user selected cleanup.
- Never auto-delete original source material.

## YouTube Integration Flow

1. Connect one account via system-browser OAuth with localhost callback.
2. Store tokens in OS secure storage.
3. Build upload jobs from outputs.
4. Upload as `Unlisted` by default.
5. Create/fetch trip playlist and add videos when enabled.
6. Save links and status.
7. Handle errors with retry/backoff; surface actionable failure details.

## Privacy and Security
- Request minimum OAuth scopes for upload + playlist operations.
- Keep secrets/tokens out of plain-text project data.
- Keep visibility explicit and safe by default.
- Preserve user originals by default.
- Apply cleanup only to generated upload artifacts after confirmed success.

## Distribution Architecture (MVP/Beta)
- Publish beta installers via GitHub releases.
- Sign/notarize builds from the first beta release.
- Support configurable update behavior:
  - notify-only (default)
  - background download then restart prompt
- Maintain manual installer fallback when auto-update is unavailable.
- Use in-app log export + GitHub Issues as beta bug-report workflow.
- After successful friend beta, keep GitHub releases as the first public channel with a simple landing page that points to releases.
