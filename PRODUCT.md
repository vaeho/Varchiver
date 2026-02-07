# PRODUCT

## One-Paragraph Overview
Varchiver is a desktop app for snowboard trip footage where one person imports videos from local sources, organizes them in a simple trip structure, performs lightweight edits, and uploads directly to YouTube for reliable streaming and sharing. The product prioritizes low ongoing cost, practical quality retention (up to source resolution tier with a 4K default ceiling), and a workflow that moves quickly from raw footage to shareable trip videos.

## Facts / Assumptions / Decisions / Open Questions

### Facts (from user)
- One person is usually the trip operator.
- Sources may include GoPro SD card, wired camera, desktop files, and phone files.
- YouTube is the hosting/sharing layer with default visibility `Unlisted`.
- Output-based uploads: separate outputs upload separately; merged output uploads as one video.
- Core editing needs are trim, split, save clips separately, reorder, and merge.
- Advanced edits requested are crop/reframe + zoom first, then audio controls; speed is lower priority.
- Color correction and stabilization are not needed.
- Typical volume is a few hours per trip, roughly 64-256 GB, often 4K/60.
- Compression should be default, with preset and advanced controls.
- Presets should clearly show what settings they include.
- High preset should prioritize high visual quality.
- Balanced preset should keep 4K (for 4K sources) with moderate bitrate.
- Codec default preference is H.265 for High/Balanced and H.264 for Smaller/Faster.
- FPS policy is preserve source fps for High/Balanced and cap fps at 60 for Smaller/Faster.
- Default preset bitrates for 4K-source workflow are:
  - High: 45 Mbps
  - Balanced: 24 Mbps
  - Smaller/Faster (1080p): 12 Mbps
- Default output container is MP4.
- Upload description default should be empty.
- Playlist default naming should be date-first, with date-only fallback if no trip name.
- Missing referenced files at upload time should be skipped while continuing other uploads, with a report.
- Upload report UX should include both quick summary and detailed view.
- Advanced export controls should include resolution, bitrate, fps, and codec.
- Title fallback format should be date-based clip numbering.
- MVP crop/zoom should be simple (static crop + simple zoom presets, no complex keyframing required).
- Audio controls should support both simple and slightly advanced behavior (mute whole clip and optional range mute).
- One YouTube account at a time is sufficient for MVP.
- macOS and Windows are both required; rollout should begin with friend beta.
- UI direction should be clean cinematic/pro media.
- Default information density should be visual-first/minimal.
- Primary workspace layout should be left library, center preview/timeline, right inspector.
- Both light and dark themes should be first-class, with dark default.
- UX/design quality bar is explicitly high: polished, production-grade, animation-rich, and enjoyable for repeated use.

### Assumptions (to validate)
- Single-user local workflow remains the MVP target.
- Duplicate detection is still out of MVP.
- "Quality preserved" means resolution tier target, not bitrate-identical output.

### Decisions (current)
- MVP supports multi-source import by one operator per trip.
- Trip structure is minimally guided: `Raw` and `Highlights`.
- Storage mode is controlled as a global app setting, default `reference-in-place`, changed only when user updates settings.
- Export path provides three presets plus advanced controls.
- Preset behavior default:
  - `High` prioritizes quality over size/speed.
  - `Balanced` keeps 4K for 4K sources at 24 Mbps.
  - `Smaller/Faster` defaults to 1080p for 4K inputs.
- Transcode/compress before upload is default behavior.
- Upload preflight asks whether to keep/remove generated upload files, with remember-choice option and settings override.
- Failed/interrupted uploads keep generated artifacts for retry.
- App auto-creates a trip playlist by default and can be configured off.
- Default playlist naming is `Date - TripName`, with date-only fallback.
- Metadata is auto-filled by default and editable, with empty description default.
- Title fallback format is `Date - Clip N`.
- Advanced edits target order is crop/reframe + zoom first, then audio controls; speed is deferred to v1.
- MVP crop/zoom uses static crop + simple zoom presets (no keyframed motion requirement).
- Crop/zoom MVP interaction uses preset buttons plus a manual intensity slider.
- MVP audio controls require whole-clip mute.
- Audio range mute is a stretch capability: include if reliable without destabilizing core workflows, otherwise defer to v1.
- If H.265 is unavailable on a device, export falls back automatically to H.264 while preserving preset intent.
- H.265 fallback is surfaced with a non-blocking notice in export/upload reporting.
- Missing references during upload are skipped and reported, not hard-blocking the whole queue.
- Upload results are shown in both quick summary and detailed report views.
- Detailed report supports both retry-all and retry-selected actions.
- Update behavior should be configurable between notify-only and background-download-then-prompt.
- Default update behavior is notify-only.
- Near-term distribution scope is GitHub releases (friend beta and immediate next phase).
- Friend-beta release cadence is on-demand/manual via GitHub releases.
- Friend-beta bug reporting uses in-app log export plus GitHub Issues.
- GitHub issue intake uses separate templates by category (import/export/upload/crash).
- First public step after successful friend beta is a simple landing page that links to GitHub releases.
- Implementation stack baseline:
  - Electron + TypeScript desktop runtime.
  - `electron-builder` for packaging/release artifacts.
  - React + TypeScript renderer (Vite build).
  - SQLite + Drizzle ORM for local persistence.
  - Bundled FFmpeg/FFprobe per platform.
  - Proxy-first preview/edit playback.
  - Lazy proxy generation on first preview request (not full pre-generation at import).
  - Separate local worker process for transcode/upload job execution.
  - Worker implemented as Electron utility process.
  - Main<->worker communication via typed RPC contract.
  - Default queue concurrency of 2 jobs with reliability guardrails (auto-fallback to 1 on instability).
  - OAuth via system browser with localhost callback flow.
  - App-managed data directories under standard OS app-data locations.
  - GitHub Actions for CI builds/releases.
  - Signed/notarized builds from first friend-beta release.
  - Public repo strategy from early stage.
- UI/UX baseline:
  - Clean cinematic visual language.
  - Visual-first density with clear hierarchy and generous spacing.
  - Three-pane workspace layout (`Library | Canvas | Inspector`).
  - Dual-theme support (dark default, light parity).
  - Motion and interaction polish are first-class deliverables, not post-MVP cleanup.

### Open Questions
- None blocking MVP implementation.
- Future strategic revisit (post-public-preview): evaluate broader distribution channels beyond GitHub releases.

## Target Users / Personas
- Trip Archivist: owner/operator who imports, edits, uploads.
- Trip Viewers: friends consuming links/playlists.
- Friend Beta Testers (especially Windows users): validate reliability before public release.

## JTBD
- After a trip, help me turn large raw footage into streamable links fast.
- Let me do practical highlight editing without pro-NLE complexity.
- Let me control compression and cleanup behavior without risking data loss.

## Core Workflow

### Happy Path
1. User creates a trip.
2. User imports files from one or more local sources.
3. App organizes assets into `Raw` and `Highlights`.
4. User performs core edits (trim/split/extract/reorder/merge) and optional advanced edits where available.
5. User selects preset (`High`, `Balanced`, `Smaller/Faster`) or advanced export controls.
6. User reviews auto-filled upload metadata (description starts empty).
7. User chooses upload cleanup behavior (with remember option).
8. App uploads to YouTube (`Unlisted`), adds videos to trip playlist, skips missing references, and shows summary + detailed completion report/links.

### Key Edge Cases
- Large 4K/60 footage causing long transcode and upload windows.
- Mixed source codecs/resolutions in one trip.
- Missing referenced files in reference mode.
- Partial advanced-edit instability (must not break core path).
- Interrupted upload requiring safe retry without re-transcoding.

## Feature List

### MVP
- Trip creation + minimal structure (`Raw`, `Highlights`).
- Multi-source local import.
- Global storage mode setting (default reference-in-place).
- Core non-destructive edits: trim, split, clip extraction, reorder, merge.
- Export with three presets + advanced controls and visible preset details.
- Advanced controls include resolution, bitrate, fps, and codec.
- Advanced edits in MVP: static crop/reframe, simple zoom presets, and whole-clip audio mute.
- YouTube OAuth/upload with default `Unlisted`.
- Auto-filled editable metadata (empty description default).
- Auto playlist per trip with configurable toggle and date-first naming.
- Upload cleanup prompt with remember-choice behavior.
- Retry-safe artifact retention on failed uploads.
- Skip-and-report behavior for missing files during upload queue.
- Post-run reporting includes both quick summary and detailed retry-capable view.
- Single-account support for MVP.
- Cross-platform target: macOS + Windows.

### v1
- Speed controls.
- Audio range mute if deferred by MVP reliability gate.
- Advanced edits that miss MVP reliability bar.
- Better metadata templates and bulk metadata tools.
- Optional duplicate detection if low-cost.

### Later
- Multi-account support.
- Multi-contributor workflows.
- Rich tagging/search/filtering.
- Wider public distribution polish.

## Non-Goals
- Proprietary cloud video hosting.
- Full professional editing suite.
- Social feed/community features.

## Success Metrics
- Median time from import start to first shareable YouTube URL.
- Upload completion and retry recovery rate on 64-256 GB trips.
- % outputs available at intended resolution tier after YouTube processing.
- Friend-beta satisfaction and repeat usage across macOS and Windows.
