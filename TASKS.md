# TASKS

This tracker covers active post-MVP stabilization work.

## Progress Snapshot

| Track | Status | Notes |
|---|---|---|
| RC1 Stability and Tooling | IN_PROGRESS | Proxy reliability hardening landed; seek/playhead regressions still blocking acceptance |
| RC1 Manual QA | BLOCKED | Exploratory pass surfaced multiple P0 workflow blockers before formal cross-platform signoff |
| RC1 UX and Workflow Corrections | IN_PROGRESS | Triage and implement editor, library, sequence, export, and upload usability fixes |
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
- [ ] Validate behavior on mixed codec 4K sample set.

Acceptance Checklist:
- [ ] Preview seek/playback remains stable on long clips.
- [ ] Corrupted/partial proxy files are auto-recovered.
- [ ] Missing-source behavior surfaces actionable error and does not crash editor.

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

Acceptance Checklist:
- [x] `pnpm install` works cleanly.
- [x] `pnpm typecheck`, `pnpm lint`, and `pnpm build` pass.
- [x] CI workflow uses pnpm install/build/package commands.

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

Acceptance Checklist:
- [ ] Manual QA checklist completed with no P0 blockers.
- [ ] Branch baseline is consolidated and ready for ongoing iteration.

Progress Notes:
- `2026-03-05` Blocked by user-reported P0 UX/workflow issues in preview, editing, and upload flow.

## Story RC1-S4: Editor Playback and Clip Workflow Fixes
- Story ID: `RC1-S4`
- Status: `IN_PROGRESS`
- Priority: `P0`
- Last Updated: `2026-03-06`
- Assignee: `vaeho`

Task Checklist:
- [x] Fix preview seeking so both native video controls and custom timeline seeking work reliably.
- [x] Prevent playhead reset while adjusting trim in/out handles and inputs.
- [x] Remove confusing "Jump to In" control until a clearer trimmed-playback affordance is designed.
- [x] Rework split interaction to be intuitive and not surprise users with unintended automatic outcomes.
- [x] Add clear clip review affordance so created clips can be previewed before export/upload.
- [x] Move primary "Create Clip" action next to timeline controls.
- [x] Redesign crop/zoom/audio controls for clearer editing UX and better discoverability.
- [x] Move editor back navigation to left side with clearer affordance (arrow + label).

Acceptance Checklist:
- [ ] Seeking works predictably on long proxy previews from both controls and timeline.
- [ ] Trim edits do not force replay from start unless user explicitly seeks to start.
- [ ] Split flow and clip review are understandable without prior tool knowledge.

Progress Notes:
- `2026-03-05` User QA reported seek brokenness, playhead reset friction, and confusing split/back UX.
- `2026-03-05` Moved clip editor back control to left with arrow label for clearer navigation.
- `2026-03-05` Reworked `media-local://` handling to serve explicit byte-range responses, reducing seek failures in Chromium preview playback.
- `2026-03-05` Added clip-editor seek clamping/pending-seek sync, `Jump to In` action, selected-clip split flow, and selected-clip preview playback to improve trim/split predictability.
- `2026-03-05` Follow-up reliability pass replaced `media-local://` serving with native `registerFileProtocol` path resolution, removed aggressive continuous seek-clamp loop, and added custom preview controls (play/pause, scrubber, +/-5s) to reduce stutter and improve seeking UX.
- `2026-03-05` Removed confusing jump control, moved `Create Clip` next to timeline, and queued crop/zoom/audio UX redesign as remaining editor UX scope.
- `2026-03-06` Replaced the rejected adjustments-panel concept with a preview-first reframing flow: direct on-preview frame drag/resize, editable zoom percentage, preview volume control, inline `Reframe` affordance with presets, and saved crop/audio edits that persist into export.
- `2026-03-06` Iterated the clip editor dock spacing/alignment so range, framing, zoom, and audio share a consistent single-row control rhythm without hidden-state layout collapse.

## Story RC1-S5: Library Grid Usability and Scale
- Story ID: `RC1-S5`
- Status: `IN_PROGRESS`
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

Acceptance Checklist:
- [ ] Users can select and manage multiple assets without visual ambiguity.
- [ ] Large trips remain navigable with stable thumbnail sizing and scrolling.
- [ ] Duplicate import behavior is explicit and predictable.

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
- Status: `IN_PROGRESS`
- Priority: `P1`
- Last Updated: `2026-03-05`
- Assignee: `vaeho`

Task Checklist:
- [ ] Clarify sequence purpose in-product with concise helper copy and empty-state guidance.
- [ ] Reduce or collapse sequence panel footprint when empty to avoid hiding export controls.
- [ ] Move sequence composition workflow out of single-asset context into trip-level compilation workflow.
- [ ] Ensure sequence can compile clips across the selected trip library.
- [ ] Clarify inspector panel naming/meaning in UI copy and layout.

Acceptance Checklist:
- [ ] Sequence behavior matches user mental model for cross-clip compilation.
- [ ] Export controls remain visible and reachable regardless of sequence state.
- [ ] Inspector labeling is understandable to first-time users.

Progress Notes:
- `2026-03-05` User QA flagged sequence placement/behavior confusion and inspector naming ambiguity.

## Story RC1-S7: Export and Upload Workflow Redesign
- Story ID: `RC1-S7`
- Status: `IN_PROGRESS`
- Priority: `P0`
- Last Updated: `2026-03-05`
- Assignee: `vaeho`

Task Checklist:
- [ ] Redesign trip-level workflow: select outputs (assets/clips/sequences) then export/upload in bulk.
- [x] Clarify why Export is disabled when no source is selected; improve source selection discoverability.
- [x] Keep preset values when toggling into Advanced so users can tweak from preset baseline.
- [ ] Support one-click bulk upload of selected prepared outputs.
- [ ] Add explicit upload-intent marking model (without removing raw/highlight categorization semantics).
- [ ] Validate YouTube upload end-to-end and harden failure reporting/retry UX.

Acceptance Checklist:
- [ ] Users can prepare multiple outputs and upload in one run from a trip-level surface.
- [ ] Export controls are understandable and never appear broken without explanation.
- [ ] Upload flow is reliable enough for RC candidate smoke pass.

Progress Notes:
- `2026-03-05` User QA reported misalignment between implemented upload flow and intended bulk workflow.
- `2026-03-05` Export panel now explains disabled state and carries selected preset values into Advanced mode for tweak-based workflows.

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

Acceptance Checklist:
- [ ] Preview readiness has measurable improvement on the same sample set.
- [ ] Users receive clear progress feedback while waiting.

Progress Notes:
- `2026-03-05` User QA reported 20-30s preview wait on sub-2GB files; optimization required.
