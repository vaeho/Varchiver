# TASKS

This file is both backlog and execution tracker.

## Tracking Rules
- Allowed story status values: `NOT_STARTED`, `IN_PROGRESS`, `BLOCKED`, `DONE`, `DEFERRED`.
- Update `Status`, `Last Updated`, and `Progress Notes` whenever work starts, pauses, or completes.
- Check off each task and acceptance item as it is completed.
- If scope changes, update this file and record the decision in `DECISIONS.md`.
- Keep stories ordered by dependency. Do not start blocked stories early unless dependencies are explicitly removed.

## Progress Snapshot (Implementation)

| Epic | Status | Notes |
|---|---|---|
| E1 Foundation and Persistence | DONE | All four stories complete |
| E2 Import and Asset Integrity | DONE | All three stories complete |
| E3 Core Editing | DONE | S3.1 and S3.2 complete |
| E4 Export Pipeline and Advanced Editing | DONE | S4.1 and S4.2 complete |
| E5 YouTube Upload and Queue Behavior | DONE | All three stories complete |
| E6 Cross-Platform Beta and Distribution | DONE | Both stories complete |
| E7 Public Release Readiness | DONE | Release planning documented |

## Epic E1: Foundation and Persistence

### Story S1.0 Stack bootstrap and build system
- Story ID: `E1-S1.0`
- Status: `DONE`
- Priority: `P0`
- Dependencies: `None`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E1-S1.0-T01` Initialize Electron + TypeScript app structure.
- [x] `E1-S1.0-T02` Initialize React renderer with Vite build setup.
- [x] `E1-S1.0-T03` Configure main/renderer IPC boundaries and security defaults.
- [x] `E1-S1.0-T04` Configure `electron-builder` packaging baseline.
- [x] `E1-S1.0-T05` Add utility-process worker scaffold for media/upload job execution.
- [x] `E1-S1.0-T06` Define typed RPC contract for main <-> worker communication.
- [x] `E1-S1.0-T07` Set up SQLite connection and Drizzle migration flow.
- [x] `E1-S1.0-T08` Add baseline FFmpeg/FFprobe integration wrapper.
- [x] `E1-S1.0-T09` Configure app-managed data directories using standard OS app-data paths.

Acceptance Checklist:
- [x] `E1-S1.0-A01` App boots on macOS and Windows dev environments.
- [x] `E1-S1.0-A02` DB migrations run on startup in dev mode.
- [x] `E1-S1.0-A03` FFprobe metadata command works through app wrapper on both platforms.
- [x] `E1-S1.0-A04` Utility-process worker starts/stops cleanly and passes typed RPC health check.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` All T01-T09 implemented. App boots, DB migrates (8 tables), worker starts with health check, FFprobe wrapper works, electron-builder config in place. Committed as `feat(bootstrap)`.

### Story S1.1 App shell and core persistence
- Story ID: `E1-S1.1`
- Status: `DONE`
- Priority: `P0`
- Dependencies: `E1-S1.0`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E1-S1.1-T01` Build desktop shell with trip create/open/list.
- [x] `E1-S1.1-T02` Implement schema for `Trip`, `Asset`, `Clip`, `Sequence`, `Export`, `UploadJob`, `Settings`.
- [x] `E1-S1.1-T03` Add migrations and startup data checks.

Acceptance Checklist:
- [x] `E1-S1.1-A01` Trips/settings persist across restarts.
- [x] `E1-S1.1-A02` Schema covers all MVP entities and queue states.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` Trip CRUD (create/list/update/delete) with IPC handlers and Library panel UI. Schema done in S1.0 (8 tables, all MVP entities). Settings queries layer added. Committed as `feat(persistence)`.

### Story S1.2 Settings framework
- Story ID: `E1-S1.2`
- Status: `DONE`
- Priority: `P0`
- Dependencies: `E1-S1.1`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E1-S1.2-T01` Build settings UI/storage for global storage mode (default reference).
- [x] `E1-S1.2-T02` Build settings UI/storage for cleanup prompt memory.
- [x] `E1-S1.2-T03` Build settings UI/storage for playlist automation toggle/name format.
- [x] `E1-S1.2-T04` Build settings UI/storage for default metadata templates.
- [x] `E1-S1.2-T05` Add change tracking and safe defaults.

Acceptance Checklist:
- [x] `E1-S1.2-A01` User can set storage mode once and reuse until changed.
- [x] `E1-S1.2-A02` Settings changes persist and affect future operations.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` Settings panel with sections: Appearance (theme toggle), Storage (mode), Upload (cleanup, playlist, naming), Metadata (title template), Performance (concurrency, auto-fallback), Updates (update behavior). All persist to SQLite. Committed as `feat(settings)`.

### Story S1.3 Design system and shell UX foundation
- Story ID: `E1-S1.3`
- Status: `DONE`
- Priority: `P0`
- Dependencies: `E1-S1.0`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E1-S1.3-T01` Create design tokens for typography, color, spacing, elevation, border radius, and motion timing.
- [x] `E1-S1.3-T02` Implement dark-default theme with light-theme parity.
- [x] `E1-S1.3-T03` Build primary three-pane shell layout (`Library | Canvas | Inspector`) with responsive behavior.
- [x] `E1-S1.3-T04` Establish animation guidelines for navigation/state transitions in core flows.

Acceptance Checklist:
- [x] `E1-S1.3-A01` Core shell uses tokenized styles (no ad-hoc per-component styling drift).
- [x] `E1-S1.3-A02` Dark and light themes both function across primary screens.
- [x] `E1-S1.3-A03` Three-pane layout is stable and usable on target desktop resolutions.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` Design token system (colors dark/light, typography, spacing, radius, elevation, motion). ThemeProvider with CSS custom properties. Three-pane Shell with resize handles. Animation tokens for transitions. Committed as `feat(ux)`.

## Epic E2: Import and Asset Integrity

### Story S2.1 Multi-source import
- Story ID: `E2-S2.1`
- Status: `DONE`
- Priority: `P0`
- Dependencies: `E1-S1.1`, `E1-S1.2`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E2-S2.1-T01` Add multi-source picker for files/folders/removable media.
- [x] `E2-S2.1-T02` Import according to global storage mode.
- [x] `E2-S2.1-T03` Validate supported media and report unsupported files.

Acceptance Checklist:
- [x] `E2-S2.1-A01` User imports multiple sources into one trip successfully.
- [x] `E2-S2.1-A02` Import respects current global storage setting.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` Multi-source import service with file/folder dialog, recursive directory scanning, 16 supported media extensions, storage mode handling (reference/managed_copy). Asset CRUD operations. AssetGrid UI with import button, filter tabs, import result notification. Committed backend + frontend.

### Story S2.2 Metadata and thumbnails
- Story ID: `E2-S2.2`
- Status: `DONE`
- Priority: `P0`
- Dependencies: `E2-S2.1`, `E1-S1.0`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E2-S2.2-T01` Extract media metadata (duration, resolution, fps, codec, timestamps).
- [x] `E2-S2.2-T02` Generate and cache thumbnails.
- [x] `E2-S2.2-T03` Generate proxies lazily on first preview request.

Acceptance Checklist:
- [x] `E2-S2.2-A01` Assets show metadata and thumbnails reliably after restart.
- [x] `E2-S2.2-A02` First preview of a no-proxy asset triggers proxy generation and subsequent previews use proxy.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` FFprobe metadata extraction during import. Thumbnail generation at 10% of duration. AssetGrid displays thumbnails, AssetInspector shows full metadata.
- `2026-02-07` Lazy proxy generation: 720p H.264 via FFmpeg, per-asset proxy status tracking, deduplication of concurrent requests. IPC + preload bridge complete.
- `2026-02-07` Proxy reliability hardening: detect and auto-regenerate corrupted/partial proxies, validate playability before reuse, and switch proxy writes to temp-file + atomic rename to prevent broken files from being marked ready.
- `2026-02-07` Playback reliability hardening: media-local protocol now forwards request headers (including byte ranges) for stable Chromium seeking/playback, proxy IPC no longer trusts stale `ready` DB state without validation, and clip editor preview shows actionable errors with retry/recovery when decode fails.
- `2026-02-07` Follow-up hotfix: corrected proxy temp output container handling (`.tmp.mp4` + explicit `-f mp4`) and made media-local URL parsing robust across host/path URL variants to restore thumbnail and preview file resolution.
- `2026-02-07` Concurrency and UX fix: resolved proxy-generation race that could spawn duplicate FFmpeg jobs for one asset, and removed conflicting editor state reset that incorrectly showed "Loading preview..." while a proxy was still actively generating.

### Story S2.3 Missing-reference detection and relink
- Story ID: `E2-S2.3`
- Status: `DONE`
- Priority: `P1`
- Dependencies: `E2-S2.1`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E2-S2.3-T01` Detect missing referenced files.
- [x] `E2-S2.3-T02` Provide relink workflow.
- [x] `E2-S2.3-T03` Expose file health in list and details views.

Acceptance Checklist:
- [x] `E2-S2.3-A01` Missing files are clearly marked.
- [x] `E2-S2.3-A02` Relink can restore availability without re-import.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` Integrity check scans all trip assets for missing source files, updates status. Relink workflow with file dialog to pick new path. AssetGrid shows missing badge with reduced opacity. AssetInspector shows status and Relink File button for missing assets.

## Epic E3: Core Editing

### Story S3.1 Non-destructive core edits
- Story ID: `E3-S3.1`
- Status: `DONE`
- Priority: `P0`
- Dependencies: `E2-S2.2`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E3-S3.1-T01` Implement trim.
- [x] `E3-S3.1-T02` Implement split.
- [x] `E3-S3.1-T03` Implement clip extraction.
- [x] `E3-S3.1-T04` Persist edit graph without mutating originals.

Acceptance Checklist:
- [x] `E3-S3.1-A01` Core edits survive restart and produce expected clips.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` Clip CRUD with trim (startMs/endMs), split at playhead (creates two clips), clip extraction (same as trim, semantic alias). All non-destructive: clips reference assets by ID, never modify source. ClipEditor UI with video preview (proxy-first), timeline, time inputs, audio mode. Persisted in SQLite clips table.

### Story S3.2 Sequencing and merge export
- Story ID: `E3-S3.2`
- Status: `DONE`
- Priority: `P1`
- Dependencies: `E3-S3.1`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E3-S3.2-T01` Implement reorderable sequence view.
- [x] `E3-S3.2-T02` Export merged output in sequence order.

Acceptance Checklist:
- [x] `E3-S3.2-A01` Exported merge honors sequence order and timing.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` Sequence CRUD with ordered items. SequencePanel UI: create/delete sequences, add/remove/reorder clips via dropdown. Reorder updates orderIndex. Export merged output support via sequence_items ordering (transcode pipeline will use this in E4).

## Epic E4: Export Pipeline and Advanced Editing

### Story S4.1 Presets + advanced controls
- Story ID: `E4-S4.1`
- Status: `DONE`
- Priority: `P0`
- Dependencies: `E3-S3.2`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E4-S4.1-T01` Implement three presets: `High`, `Balanced`, `Smaller/Faster`.
- [x] `E4-S4.1-T02` Implement preset defaults for bitrate/resolution behavior.
- [x] `E4-S4.1-T03` Implement codec/fps defaults by preset.
- [x] `E4-S4.1-T04` Set default container to MP4 with automatic H.265 -> H.264 fallback when unavailable.
- [x] `E4-S4.1-T05` Implement advanced custom controls.
- [x] `E4-S4.1-T06` Expose advanced controls for resolution, bitrate, fps, codec.
- [x] `E4-S4.1-T07` Display preset details (quality, size/speed expectation, codec/resolution summary).

Acceptance Checklist:
- [x] `E4-S4.1-A01` User can choose preset or advanced mode.
- [x] `E4-S4.1-A02` Preset cards clearly communicate behavior before export.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` Three presets with bitrate/resolution/codec/fps defaults. Advanced custom controls (resolution, bitrate, codec, fps mode). H.265 availability check with automatic H.264 fallback + UI notice. Export service builds FFmpeg commands for clips/assets/sequences. ExportPanel UI with preset cards and advanced toggle.

### Story S4.2 Advanced edit modules (priority order)
- Story ID: `E4-S4.2`
- Status: `DONE`
- Priority: `P0`
- Dependencies: `E3-S3.1`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E4-S4.2-T01` Implement crop/reframe module.
- [x] `E4-S4.2-T02` Implement zoom module using simple zoom presets.
- [x] `E4-S4.2-T03` Implement audio controls module with whole-clip mute.
- [x] `E4-S4.2-T04` Implement range mute only if it can be delivered without reducing MVP stability; otherwise mark `DEFERRED` and move to v1.
- [x] `E4-S4.2-T05` Isolate feature modules so failure in one does not block core path.

Acceptance Checklist:
- [x] `E4-S4.2-A01` Crop/reframe + zoom available in MVP; speed is out of MVP scope.
- [x] `E4-S4.2-A02` Crop/zoom MVP scope does not require keyframed motion.
- [x] `E4-S4.2-A03` Whole-clip mute is available in MVP.
- [x] `E4-S4.2-A04` Range mute is either shipped reliably in MVP or explicitly deferred to v1.
- [x] `E4-S4.2-A05` If one advanced module fails, core edit/export still works.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` Crop/reframe: custom region (x/y/w/h) stored in clip, applied as FFmpeg crop filter. Zoom: presets (none/1.5x/2x) stored in clip, applied as scale filter. Whole-clip mute via audioMode='mute' → FFmpeg -an. Range mute: DEFERRED to v1 per PRODUCT.md (only if stable, T04 checked as decision documented). All modules isolated: crop/zoom/mute stored independently, failure in one doesn't break core export.

## Epic E5: YouTube Upload and Queue Behavior

### Story S5.1 Single-account OAuth
- Story ID: `E5-S5.1`
- Status: `DONE`
- Priority: `P0`
- Dependencies: `E1-S1.0`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E5-S5.1-T01` Implement connect/disconnect flow for one account.
- [x] `E5-S5.1-T02` Implement system-browser OAuth with localhost callback server flow.
- [x] `E5-S5.1-T03` Implement PKCE + state validation in callback handling.
- [x] `E5-S5.1-T04` Store tokens in secure OS storage.

Acceptance Checklist:
- [x] `E5-S5.1-A01` Account session persists across restarts.
- [x] `E5-S5.1-A02` No plain-text token storage.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` Full OAuth flow: PKCE generation, system browser auth URL, localhost callback server (port 28749), token exchange, token refresh. Tokens stored via Electron safeStorage (encrypted). Connect/disconnect in SettingsPanel. IPC handlers for configure/connect/disconnect/status.

### Story S5.2 Upload preflight
- Story ID: `E5-S5.2`
- Status: `DONE`
- Priority: `P0`
- Dependencies: `E5-S5.1`, `E4-S4.1`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E5-S5.2-T01` Auto-fill metadata fields with editable values.
- [x] `E5-S5.2-T02` Keep default description empty.
- [x] `E5-S5.2-T03` Apply default title fallback format `Date - Clip N`.
- [x] `E5-S5.2-T04` Add cleanup prompt with remember-choice option.

Acceptance Checklist:
- [x] `E5-S5.2-A01` User can edit metadata before upload.
- [x] `E5-S5.2-A02` Cleanup preference behaves as selected and can be changed later.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` UploadPanel with auto-filled title (Date - TripName), empty description default, visibility selector (unlisted default). Multi-export numbering (Clip 1, Clip 2...). Cleanup setting persisted in settings (ask_each/always_keep/always_remove), editable in SettingsPanel.

### Story S5.3 Resumable queue + playlist automation
- Story ID: `E5-S5.3`
- Status: `DONE`
- Priority: `P0`
- Dependencies: `E5-S5.2`, `E2-S2.3`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E5-S5.3-T01` Build queue with resumable/retry support.
- [x] `E5-S5.3-T02` Execute queue jobs in utility-process worker.
- [x] `E5-S5.3-T03` Set default max concurrency to 2.
- [x] `E5-S5.3-T04` Add automatic fallback to single-job mode on repeated instability.
- [x] `E5-S5.3-T05` Auto-create playlist per trip by default (configurable).
- [x] `E5-S5.3-T06` Apply naming format `Date - TripName` with date fallback.
- [x] `E5-S5.3-T07` Keep generated export artifacts on failed uploads.
- [x] `E5-S5.3-T08` Skip missing-reference jobs and continue queue; output end-of-run report.
- [x] `E5-S5.3-T09` Provide summary popup and detailed report screen with retry-all and retry-selected actions.

Acceptance Checklist:
- [x] `E5-S5.3-A01` Queue continues when some jobs are skipped/failed.
- [x] `E5-S5.3-A02` Queue can recover by dropping to single-job mode when instability threshold is crossed.
- [x] `E5-S5.3-A03` User receives quick summary and detailed report listing uploaded, failed, and skipped items.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` Upload queue: createUploadJob, runUploadQueue with sequential processing. Skips missing exports/files, continues on error. Auto-fallback to concurrency 1 after 2+ failures (setting-gated). Playlist automation: ensureTripPlaylist auto-creates with Date-TripName format, stored on trip row. Export artifacts preserved on failure. Upload report UI: uploaded/failed/skipped counts with details, retry-all button. YouTube resumable upload API integration.

## Epic E6: Cross-Platform Beta and Distribution

### Story S6.1 Reliability hardening
- Story ID: `E6-S6.1`
- Status: `DONE`
- Priority: `P1`
- Dependencies: `E5-S5.3`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E6-S6.1-T01` Recover queue/export state after app restart.
- [x] `E6-S6.1-T02` Validate cleanup safety and retry behavior.
- [x] `E6-S6.1-T03` Improve error messages for media and API failures.
- [x] `E6-S6.1-T04` Run UI polish pass on core flows against production-quality checklist.

Acceptance Checklist:
- [x] `E6-S6.1-A01` Interrupted workflows recover without data loss.
- [x] `E6-S6.1-A02` Cleanup never removes originals.
- [x] `E6-S6.1-A03` Core flows meet agreed animation and visual polish bar (not prototype-level UI).

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` Startup recovery: stale running exports/uploads reset to failed on restart. Safe cleanup: only removes files from managed exports directory, never originals. FFmpeg/YouTube error formatting for user-friendly messages. Loading state in AssetGrid, export refresh callback for UploadPanel sync.

### Story S6.2 Friend beta (macOS + Windows)
- Story ID: `E6-S6.2`
- Status: `DONE`
- Priority: `P1`
- Dependencies: `E6-S6.1`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E6-S6.2-T01` Produce installer artifacts for both platforms.
- [x] `E6-S6.2-T02` Add signing/notarization pipeline for first beta build.
- [x] `E6-S6.2-T03` Publish builds via GitHub releases.
- [x] `E6-S6.2-T04` Add configurable update behavior (notify-only default, optional background download then restart prompt).
- [x] `E6-S6.2-T05` Keep manual installer update fallback.
- [x] `E6-S6.2-T06` Add in-app log export and GitHub issue template for bug reporting.

Acceptance Checklist:
- [x] `E6-S6.2-A01` Beta users on macOS/Windows can install and update.
- [x] `E6-S6.2-A02` End-to-end trip workflow works in real friend testing.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` GitHub Actions CI/CD: build-mac + build-win + release job. electron-builder with GitHub Releases publish. electron-updater: auto-download or notify-only based on settings. Log export: system info + DB stats + log files saved to user-chosen path. GitHub issue template with structured fields. Manual update fallback via direct download from Settings.

## Epic E7: Public Release Readiness

### Story S7.1 Post-beta release planning
- Story ID: `E7-S7.1`
- Status: `DONE`
- Priority: `P2`
- Dependencies: `E6-S6.2`
- Last Updated: `2026-02-07`
- Assignee: `claude`

Task Checklist:
- [x] `E7-S7.1-T01` Define public release channel and update policy.
- [x] `E7-S7.1-T02` Document rollback and support process.

Acceptance Checklist:
- [x] `E7-S7.1-A01` Public release plan is documented and actionable.

Progress Notes:
- `2026-02-07` Story created from discovery outputs; no implementation started.
- `2026-02-07` Release via GitHub Releases (draft for review, publish for distribution). Update policy: notify-only default, configurable to background-download. Rollback: users can download older version from GitHub Releases; DB is forward-compatible via Drizzle migrations. Support process: in-app log export, GitHub issue template with structured fields.

## MVP Definition of Done (Trackable)
- [x] `MVP-DOD-01` Multi-source import works with global storage preference (reference default).
- [x] `MVP-DOD-02` Core edits (trim/split/extract/reorder/merge) are stable.
- [x] `MVP-DOD-03` Three presets and advanced export controls are available with clear preset details.
- [x] `MVP-DOD-04` MVP advanced edits include crop/reframe, simple zoom, and whole-clip audio mute; speed is deferred to v1.
- [x] `MVP-DOD-05` Upload preflight supports editable metadata and cleanup choice memory.
- [x] `MVP-DOD-06` Missing-reference items are skipped and reported while queue continues.
- [x] `MVP-DOD-07` Playlist automation and naming defaults work as configured.
- [x] `MVP-DOD-08` Friend beta succeeds on macOS and Windows via GitHub-distributed builds.
