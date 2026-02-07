# PLAN

## Milestones

### M0 Discovery Baseline (completed)
Deliverables:
- Product scope and decisions captured across all planning docs.
- Advanced-edit MVP cut line and post-beta release strategy are now locked for implementation.

Exit criteria:
- Docs are implementation-ready for foundation build kickoff.

### M1 Foundation and Import
Deliverables:
- App bootstrap with Electron + TypeScript and React renderer (Vite).
- Packaging baseline via `electron-builder`.
- SQLite + Drizzle schema and migration baseline.
- Worker-process foundation for background media/upload job execution.
- Utility-process implementation for worker runtime.
- Typed RPC contract between main process and worker.
- UI foundation:
  - design tokens (color, type, spacing, radius, motion)
  - theme system (dark default + light parity)
  - three-pane app shell (`Library | Canvas | Inspector`)
- Desktop app shell with trip lifecycle.
- Local persistence for trips/assets/clips/exports/uploads/settings.
- App-managed storage paths under standard OS app-data directories.
- Multi-source import and minimal trip structure (`Raw`, `Highlights`).
- Global storage mode setting (default `reference-in-place`) with changeable settings UI.
- Reference integrity tooling (missing-file detection + relink).

Exit criteria:
- User can import and organize trips reliably in reference mode and recover missing paths.

### M2 Editing and Export
Deliverables:
- Core non-destructive edits: trim, split, clip extraction, reorder, merge.
- Export pipeline with three presets (`High`, `Balanced`, `Smaller/Faster`) and advanced controls.
- Preset default behavior:
  - `High` = quality-priority, 45 Mbps for 4K source
  - `Balanced` = 4K (for 4K source), 24 Mbps
  - `Smaller/Faster` = 1080p default for 4K sources, 12 Mbps
- Codec default behavior:
  - `High`/`Balanced` = H.265
  - `Smaller/Faster` = H.264
- FPS default behavior:
  - `High`/`Balanced` = preserve source fps
  - `Smaller/Faster` = capped at 60 fps
- Container default behavior:
  - presets use MP4 by default
- Preset transparency UI that shows resolution/bitrate/codec implications.
- Advanced controls expose resolution, bitrate, fps, and codec.
- Advanced-edit implementation priority:
  - crop/reframe + zoom first
  - audio controls second
  - speed deferred to v1
- Crop/zoom MVP scope is static crop + simple zoom presets.
- Audio MVP scope requires whole-clip mute; range mute is optional and can defer to v1 if it threatens reliability.
- Feature isolation so one advanced edit failure does not break core flow.
- Queue scheduling defaults to 2 concurrent jobs with auto-fallback to 1 on instability.
- Proxy generation runs lazily on first preview request.
- Motion/polish baseline:
  - meaningful transitions for navigation, queue state, and editing actions
  - no placeholder/test-style UI patterns in core flows

Exit criteria:
- Core editing is stable and required advanced features (crop/reframe, simple zoom, whole-clip mute) meet reliability targets.

### M3 Upload and YouTube Organization
Deliverables:
- Single-account OAuth integration with secure token storage.
- OAuth handshake uses system browser + localhost callback.
- Resumable upload queue with retry/recovery.
- Pre-upload metadata step with auto-filled editable fields and empty description default.
- Pre-upload cleanup prompt (keep/remove generated file), remember-choice option, settings override.
- Trip playlist auto-create/add (default on, configurable).
- Missing-reference handling in queue: skip missing, continue others, produce run report.
- Result UX includes both summary popup and detailed report with retry entry points.
- Detailed report supports both retry-all and retry-selected actions.

Exit criteria:
- End-to-end upload is resilient and predictable for mixed-success queues.

### M4 Beta Release and Hardening
Deliverables:
- macOS and Windows friend-beta builds.
- Signed/notarized builds from first beta release.
- GitHub-based release artifact flow as primary channel.
- Configurable update behavior (notify-only default, optional background-download-then-prompt).
- GitHub Actions build/release pipeline for repeatable cross-platform artifacts.
- Stress and recovery validation on 64-256 GB mixed 4K datasets.
- Beta feedback loop (especially Windows users) and blocker fixes.
- Friend-beta bug reporting via in-app log export plus GitHub Issues.
- Public preview continues through GitHub releases + landing page, with later channel expansion based on adoption.

Exit criteria:
- Friend beta users can complete full workflow on both platforms with no critical blockers.

## Risks and Mitigations

- Risk: Large 4K uploads remain slow.
Mitigation: clear preset ladder, queue controls, retries, visible progress/ETA.

- Risk: Reference mode breaks when files move.
Mitigation: missing-file flags, relink assistant, skip-and-report upload behavior.

- Risk: Advanced edit features destabilize pipeline.
Mitigation: feature isolation, staged rollout by priority, defer low-stability items.

- Risk: UI polish slips late and MVP feels prototype-like.
Mitigation: define UI quality acceptance gates early and review against production-grade checklist each milestone.

- Risk: Two-job concurrency may reduce reliability on some machines.
Mitigation: adaptive fallback to single-job mode with automatic trigger + user override.

- Risk: Cleanup choice confusion or data loss.
Mitigation: explicit prompt, remember-choice visibility, cleanup only on confirmed success.

- Risk: GitHub auto-update path may be unreliable on some systems.
Mitigation: fallback manual installer updates from GitHub releases.

## Testing and Validation Plan

### Functional validation
- Import from SD-backed folders, local folders, phone-exported files.
- Validate global storage setting behavior and setting changes.
- Validate core edits and merged exports.
- Validate three presets + advanced controls with clear summaries.
- Validate playlist auto-create and configurable disable flow.
- Validate three-pane UX flow, theme parity, and polished animation behavior in core actions.

### Reliability validation
- Interrupt transcode/upload and verify resume behavior.
- Verify failed uploads keep artifacts for retry.
- Verify missing referenced files are skipped and reported without stopping full queue.
- Verify cleanup only runs after successful upload when selected.

### Performance validation
- Test representative ~64 GB and ~256 GB trips with mixed 4K/60 sources.
- Measure time to first shareable URL and full-queue completion rate.

### Beta validation
- Gather macOS and Windows friend-beta feedback.
- Track issue classes, reproduction rate, and fix turnaround.

### MVP success signal
- Real users complete import -> edit -> upload -> share across macOS and Windows without external fallback tools.
