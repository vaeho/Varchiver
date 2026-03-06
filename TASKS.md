# TASKS

This tracker covers active post-MVP stabilization work.

## Progress Snapshot

| Track | Status | Notes |
|---|---|---|
| RC1 Stability and Tooling | IN_PROGRESS | Editor trim-first workflow is in place; playback/performance validation still remains |
| RC1 Manual QA | BLOCKED | Exploratory pass surfaced multiple P0 workflow blockers before formal cross-platform signoff |
| RC1 UX and Workflow Corrections | IN_PROGRESS | Trip-level compilations now land as real assets; upload pipeline now streams from disk and surfaces uploaded state, with live YouTube validation still remaining |
| RC1 Branch and Release Hygiene | NOT_STARTED | Consolidate branches and publish clean baseline |

## Story RC1-S1: Playback and Proxy Reliability
- Story ID: `RC1-S1`
- Status: `IN_PROGRESS`
- Priority: `P0`
- Last Updated: `2026-03-05`
- Assignee: `vaeho`

Task Checklist:
- [x] Harden proxy generation with temp-file + atomic rename.
- [x] Validate existing proxy files before reuse.
- [x] Improve proxy error handling in preview IPC flow.
- [x] Improve clip preview recovery UX.

Progress Notes:
- `2026-03-05` Continued reliability hardening for preview proxy lifecycle and clip editor recovery states.
- `2026-03-05` Exploratory QA found unresolved seek/playhead behavior regressions; acceptance remains open.

## Story RC1-S2: Tooling Baseline and Package Manager Migration
- Story ID: `RC1-S2`
- Status: `DONE`
- Priority: `P0`
- Last Updated: `2026-03-05`
- Assignee: `vaeho`

Task Checklist:
- [x] Migrate scripts and workflow assumptions from npm to pnpm.
- [x] Replace npm lockfile with pnpm lockfile.
- [x] Ensure typecheck/lint/build pass from a clean install.
- [x] Update docs and onboarding commands to pnpm.

Progress Notes:
- `2026-03-05` Began migration from npm to pnpm and aligned local scripts.
- `2026-03-05` Completed pnpm migration: lockfile generated, npm lockfile removed, CI switched to pnpm, and validation commands pass.

## Story RC1-S3: Manual QA and Consolidation
- Story ID: `RC1-S3`
- Status: `BLOCKED`
- Priority: `P1`
- Last Updated: `2026-03-05`
- Assignee: `vaeho`

Task Checklist:
- [x] Capture exploratory QA findings and convert to prioritized stabilization tasks.
- [ ] Run end-to-end manual smoke workflow on macOS build.
- [ ] Run end-to-end manual smoke workflow on Windows build.
- [ ] Consolidate feature branch into release baseline branch.
- [ ] Tag and publish candidate build for friend testing.

Progress Notes:
- `2026-03-05` Blocked by user-reported P0 UX/workflow issues in preview, editing, and upload flow.

## Story RC1-S4: Editor Playback and Clip Workflow Fixes
- Story ID: `RC1-S4`
- Status: `DONE`
- Priority: `P0`
- Last Updated: `2026-03-07`
- Assignee: `vaeho`

Task Checklist:
- [x] Fix preview seeking so both native video controls and custom timeline seeking work reliably.
- [x] Prevent playhead reset while adjusting trim in/out handles and inputs.
- [x] Remove confusing "Jump to In" control until a clearer trimmed-playback affordance is designed.
- [x] Add clear clip review affordance so created clips can be previewed before export/upload.
- [x] Move primary "Create Clip" action next to timeline controls.
- [x] Redesign crop/zoom/audio controls for clearer editing UX and better discoverability.
- [x] Move editor back navigation to left side with clearer affordance (arrow + label).
- [x] Keep editor layout stable when clip-specific actions appear so surrounding controls do not shrink or jump.
- [x] Remove split from the clip editor flow and keep trimming/reframing as the core MVP edit model.

Progress Notes:
- `2026-03-05` User QA reported seek brokenness, playhead reset friction, and confusing split/back UX.
- `2026-03-05` Moved clip editor back control to left with arrow label for clearer navigation.
- `2026-03-05` Reworked `media-local://` handling to serve explicit byte-range responses, reducing seek failures in Chromium preview playback.
- `2026-03-05` Added clip-editor seek clamping/pending-seek sync, `Jump to In` action, selected-clip split flow, and selected-clip preview playback to improve trim/split predictability.
- `2026-03-05` Follow-up reliability pass replaced `media-local://` serving with native `registerFileProtocol` path resolution, removed aggressive continuous seek-clamp loop, and added custom preview controls (play/pause, scrubber, +/-5s) to reduce stutter and improve seeking UX.
- `2026-03-05` Removed confusing jump control, moved `Create Clip` next to timeline, and queued crop/zoom/audio UX redesign as remaining editor UX scope.
- `2026-03-06` Replaced the rejected adjustments-panel concept with a preview-first reframing flow: direct on-preview frame drag/resize, editable zoom percentage, preview volume control, inline `Reframe` affordance with presets, and saved crop/audio edits that persist into export.
- `2026-03-06` Iterated the clip editor dock spacing/alignment so range, framing, zoom, and audio share a consistent single-row control rhythm without hidden-state layout collapse.
- `2026-03-06` Direction tightened to trim-first editing for MVP; deeper timeline-editing behavior is intentionally deferred, and split should be removed unless it fits a broader future timeline model.
- `2026-03-06` Removed split from the clip editor and deleted the unused split IPC/database path so trimming and clip creation remain the only MVP clip-shaping actions.

## Story RC1-S5: Library Grid Usability and Scale
- Story ID: `RC1-S5`
- Status: `DONE`
- Priority: `P1`
- Last Updated: `2026-03-05`
- Assignee: `vaeho`

Task Checklist:
- [x] Add multi-select support in asset grid for batch actions.
- [x] Add explicit remove affordance for library/grid items.
- [x] Add trip editing support from Library (rename/date updates).
- [x] Add collapse/expand control for Library sidebar to maximize canvas workspace.
- [x] Fix selected-card outline so selection remains visible while hovered.
- [x] Prevent duplicate imports of the same source into the same trip (dedupe or confirm dialog).
- [x] Fix grid overflow so thumbnails keep aspect ratio and content scrolls instead of compressing.

Progress Notes:
- `2026-03-05` User QA reported hover/selection conflict, duplicate-import issues, and non-scalable dense grid layout.
- `2026-03-05` Added asset grid multi-select + Remove Selected action, surfaced clearer trip delete/edit actions, and fixed selected hover visual persistence.
- `2026-03-05` Added import-time dedupe to skip files already in the trip and duplicate paths in the current import selection.
- `2026-03-05` Tightened grid sizing/overflow behavior (`min-height: 0`, larger minimum card width) to address dense no-scroll layout reports; awaiting manual validation.
- `2026-03-05` Reworked trip actions into per-row 3-dot menu, added click-based Select mode plus Shift range selection, hardened import dedupe via canonical paths, and enforced internal scroll containers for library/grid/editor surfaces.
- `2026-03-05` Added `Ctrl/Cmd+A` select-all for filtered grid, defensive duplicate guard in asset creation, canonical source-path persistence, and additional container overflow constraints to prevent UI compression.
- `2026-03-05` Added DB startup repair for existing duplicate assets (with clip/export reference reassignment), enforced unique `(trip_id, source_path)` index, and tightened shell/content flex ownership to prevent child layout compression.
- `2026-03-05` Fixed literal `\\u00B7` ribbon rendering bug and forced fixed grid row/card dimensions with guaranteed internal vertical scrolling (`overflow-y: scroll`, `grid-auto-rows`, stable scrollbar gutter).
- `2026-03-05` Added a top-bar toggle to collapse/expand the Library pane so editing can stay canvas-focused when library context is not needed.

## Story RC1-S6: Sequence and Inspector Information Architecture
- Story ID: `RC1-S6`
- Status: `DONE`
- Priority: `P1`
- Last Updated: `2026-03-06`
- Assignee: `vaeho`

Task Checklist:
- [x] Clarify sequence purpose in-product with concise helper copy and empty-state guidance.
- [x] Reduce or collapse sequence panel footprint when empty to avoid hiding export controls.
- [x] Move sequence composition workflow out of single-asset context into trip-level compilation workflow.
- [x] Ensure sequence can compile clips across the selected trip library.
- [x] Clarify inspector panel naming/meaning in UI copy and layout.

Progress Notes:
- `2026-03-05` User QA flagged sequence placement/behavior confusion and inspector naming ambiguity.
- `2026-03-06` Reworked the old sequence concept into real `Compilation` assets with toolbar-based creation from multi-selection and a dedicated compilation editor for preview, reordering, and adding more trip assets after creation.
- `2026-03-06` Clarified inspector copy and added asset renaming so source clips, derived clips, and compilation assets can all be named cleanly without touching underlying files.

## Story RC1-S7: Export and Upload Workflow Redesign
- Story ID: `RC1-S7`
- Status: `IN_PROGRESS`
- Priority: `P0`
- Last Updated: `2026-03-06`
- Assignee: `vaeho`

Task Checklist:
- [x] Move bulk export/upload workflow to the trip asset grid for selected and marked assets.
- [x] Clarify why Export is disabled when no source is selected; improve source selection discoverability.
- [x] Keep preset values when toggling into Advanced so users can tweak from preset baseline.
- [x] Support one-click bulk upload of selected prepared outputs.
- [x] Add explicit upload-intent marking model (without removing raw/highlight categorization semantics).
- [x] Extend the bulk workflow to future compilation assets once sequence redesign lands.
- [ ] Validate YouTube upload end-to-end and harden failure reporting/retry UX.

Progress Notes:
- `2026-03-05` User QA reported misalignment between implemented upload flow and intended bulk workflow.
- `2026-03-05` Export panel now explains disabled state and carries selected preset values into Advanced mode for tweak-based workflows.
- `2026-03-06` Shifted export/upload controls into the trip asset grid: selected assets can now be marked for export/upload, acted on from the top-bar Actions menu, and filtered via dedicated `For Export` / `For Upload` tabs with one-click bulk actions.
- `2026-03-06` `Create Clip` now syncs a real derived highlight asset into the grid so clips participate in the same asset-first export/upload workflow instead of remaining hidden internal-only records.
- `2026-03-06` Compilation assets now export through the same bulk asset workflow as raw and clip-derived assets, so the remaining upload work is focused on YouTube validation and retry/reporting polish.
- `2026-03-06` Added direct export/upload actions in the inspector plus per-asset context menus in the grid, then replaced full-grid refreshes for common asset mutations with local patches to avoid visible canvas flicker during mark/queue updates.
- `2026-03-06` Reworked `Upload` into a preflight-driven batch flow: users now choose quality/export settings and YouTube metadata at upload time, matching exports are reused automatically, missing exports are prepared in the background, and upload submissions append into a shared queue runner instead of requiring manual export-first steps.
- `2026-03-06` Tightened the YouTube integration against the official API docs: upload scope narrowed to `youtube.upload` + `youtube.force-ssl`, resumable uploads now stream files from disk instead of buffering whole exports in memory, and asset rows now surface successful YouTube uploads as persistent uploaded state in the grid and inspector.
- `2026-03-06` Reworked upload execution so the preflight dialog is only a launcher: batch prep now continues in a persistent background activity panel with per-asset state, uploads can be stopped mid-run, and FFmpeg export prep is capped to a lower thread count to avoid saturating every CPU core during upload preparation.
- `2026-03-06` Fixed upload queue timing so uploads can begin as soon as the first asset is prepared instead of waiting for the whole batch, blocked stale/missing export files from being reused as valid upload inputs, and added startup/delete cleanup for orphaned exports, proxies, thumbnails, and stale temp artifacts.
- `2026-03-07` Removed playlist creation as a blocker ahead of the first upload, switched background exports to emit real FFmpeg progress, switched YouTube uploads to emit real streamed byte progress, and wired the floating upload activity panel to poll true export/upload state instead of only coarse queued/running guesses.
- `2026-03-07` Ran a direct live upload diagnostic against a real exported MP4 after enabling YouTube Data API v3; resumable chunk upload completed successfully and returned a real YouTube video ID, confirming the app needed the explicit chunked upload path rather than the previous opaque startup flow.

## Story RC1-S8: Preview Performance and Perceived Latency
- Story ID: `RC1-S8`
- Status: `IN_PROGRESS`
- Priority: `P1`
- Last Updated: `2026-03-05`
- Assignee: `vaeho`

Task Checklist:
- [ ] Profile preview startup latency on representative files and record baseline metrics.
- [ ] Optimize proxy generation/reuse path for faster first playable frame.
- [ ] Improve loading feedback during proxy generation with clearer progress messaging.
- [ ] Re-measure and document post-fix latency vs baseline.

Progress Notes:
- `2026-03-05` User QA reported 20-30s preview wait on sub-2GB files; optimization required.
