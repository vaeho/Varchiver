# DECISIONS

Decision log date format: `YYYY-MM-DD`

---

## 2026-02-07

### Decision
Use YouTube as the primary hosting and streaming layer.

### Why
Avoid ongoing storage costs while keeping reliable playback/sharing.

### Alternatives considered
- Google Drive style storage/sharing.
- Self-hosted cloud video delivery.

### Impact / follow-ups
- Requires robust OAuth, upload queueing, and retry handling.

---

## 2026-02-07

### Decision
Default upload visibility is `Unlisted`.

### Why
Private-enough sharing with low friction.

### Alternatives considered
- `Private` default.
- `Public` default.

### Impact / follow-ups
- Visibility stays editable per upload.

---

## 2026-02-07

### Decision
MVP is a single-operator workflow with multi-source local imports.

### Why
Matches real usage while avoiding collaboration complexity.

### Alternatives considered
- Single-source-only MVP.
- Multi-user collaborative ingest/edit MVP.

### Impact / follow-ups
- Import must normalize mixed source metadata and codecs.

---

## 2026-02-07

### Decision
Trip organization is minimally guided (`Raw`, `Highlights`) with custom naming.

### Why
Adds enough structure without rigid taxonomy overhead.

### Alternatives considered
- Fully free-form only.
- Strict enforced hierarchy.

### Impact / follow-ups
- Tag/search layers can be added later without migration risk.

---

## 2026-02-07

### Decision
Upload granularity follows output artifacts.

### Why
What user creates is what gets uploaded (predictable mental model).

### Alternatives considered
- Always one merged upload.
- Always upload all source clips.

### Impact / follow-ups
- Upload queue tracks one job per output.

---

## 2026-02-07

### Decision
Transcode/compress before upload is default behavior.

### Why
Controls upload time and output consistency.

### Alternatives considered
- Upload originals by default.
- Fixed single preset only.

### Impact / follow-ups
- Preset design and advanced controls must be clearly surfaced.

---

## 2026-02-07

### Decision
Quality default targets source resolution tier up to 4K, with lower output options.

### Why
Preserves quality expectations while allowing smaller/faster exports.

### Alternatives considered
- Fixed 1080p output.
- Always max quality only.

### Impact / follow-ups
- Export UI needs quick quality overrides.

---

## 2026-02-07

### Decision
Export UI ships with three presets plus advanced controls, and presets must show what they entail.

### Why
Balances simplicity with expert control and transparency.

### Alternatives considered
- Two presets only.
- Presets without visible settings detail.

### Impact / follow-ups
- Preset technical defaults are fixed; validate outcomes during beta.

---

## 2026-02-07

### Decision
`High` preset prioritizes visual quality over file size/speed, with 4K-source default target bitrate of 45 Mbps.

### Why
User expectation is that "High" should clearly mean highest practical quality.

### Alternatives considered
- High preset tuned for speed.
- High preset tuned for balance.

### Impact / follow-ups
- Requires clear quality-first preset defaults and disclosure in UI.

---

## 2026-02-07

### Decision
`Smaller/Faster` defaults to 1080p output for 4K sources at 12 Mbps.

### Why
Most intuitive consumer baseline for clearly faster/smaller exports while retaining good watchability.

### Alternatives considered
- 1440p default.
- Keep 4K with heavier compression.

### Impact / follow-ups
- Validate user satisfaction on real trip samples during beta.

---

## 2026-02-07

### Decision
`Balanced` preset keeps 4K for 4K sources at 24 Mbps.

### Why
Provides a quality/time middle path that still feels "4K native."

### Alternatives considered
- 1440p balanced default.
- 1080p balanced default.

### Impact / follow-ups
- Validate user satisfaction on real trip samples during beta.

---

## 2026-02-07

### Decision
Default output container for presets is MP4.

### Why
Most compatible and intuitive default across desktop workflows and YouTube upload pipelines.

### Alternatives considered
- MOV default container.

### Impact / follow-ups
- Advanced controls may still allow other containers later if needed.

---

## 2026-02-07

### Decision
Default codec policy: H.265 for `High` and `Balanced`, H.264 for `Smaller/Faster`.

### Why
Balances quality/efficiency for higher tiers while keeping broad compatibility in smaller/faster mode.

### Alternatives considered
- H.264 everywhere.
- User-only manual codec choice with no preset defaults.

### Impact / follow-ups
- Fallback behavior is automatic and should be surfaced clearly in UI.

---

## 2026-02-07

### Decision
FPS policy: preserve source fps for `High` and `Balanced`; cap `Smaller/Faster` at 60 fps.

### Why
Keeps quality fidelity in top tiers and improves speed/size predictability in smaller mode.

### Alternatives considered
- Preserve fps for all presets.
- Cap fps for all presets.

### Impact / follow-ups
- Keep cap visible in preset detail UI to avoid confusion.

---

## 2026-02-07

### Decision
When H.265 encode is unavailable, fallback to H.264 automatically while keeping selected preset intent.

### Why
Ensures predictable export success across mixed hardware/OS environments.

### Alternatives considered
- Hard-fail and ask user to reconfigure.
- Require manual codec override before export.

### Impact / follow-ups
- Surface fallback notice in export summary/report for transparency.

---

## 2026-02-07

### Decision
Storage mode is an app-level setting (set-and-forget), defaulting to reference-in-place.

### Why
User prefers one-time configuration rather than frequent per-import decisions.

### Alternatives considered
- Per-import selection each time.
- Per-trip selection.
- Managed-copy default.

### Impact / follow-ups
- Need strong missing-file detection and relink UX in reference mode.

---

## 2026-02-07

### Decision
Before each upload, app asks whether to keep/remove generated upload files, with remember-choice option and settings override.

### Why
Maintains per-upload control while allowing low-friction repetition.

### Alternatives considered
- Always keep.
- Always cleanup.
- Ask every time without memory.

### Impact / follow-ups
- Requires pre-upload prompt and stable preference persistence.

---

## 2026-02-07

### Decision
Failed/interrupted uploads keep generated artifacts for retry.

### Why
Avoids costly re-transcode and improves recovery.

### Alternatives considered
- Delete outputs on failure and regenerate.

### Impact / follow-ups
- Cleanup logic must run only after confirmed successful upload.

---

## 2026-02-07

### Decision
Default YouTube organization auto-creates one playlist per trip; configurable by user.

### Why
Matches archive-by-trip behavior while keeping flexibility.

### Alternatives considered
- No playlist automation.
- Manual playlist actions only.

### Impact / follow-ups
- Need stable playlist naming and opt-out behavior.

---

## 2026-02-07

### Decision
Default playlist naming is `Date - TripName`, with date-only fallback when no trip name exists.

### Why
Ensures useful naming even when trip naming is incomplete.

### Alternatives considered
- TripName-first format.
- Fully manual playlist naming only.

### Impact / follow-ups
- Needs deterministic fallback logic in upload layer.

---

## 2026-02-07

### Decision
Metadata should auto-fill by default and stay editable; upload description default is empty.

### Why
Faster flow without forcing unwanted text.

### Alternatives considered
- Fully manual metadata.
- Auto-generated description body by default.

### Impact / follow-ups
- Need metadata template controls and sensible defaults.

---

## 2026-02-07

### Decision
Default title fallback format is `Date - Clip N`.

### Why
Deterministic naming that still works when trip/clip names are missing or weak.

### Alternatives considered
- TripName-based fallback.
- Date + source-device fallback.

### Impact / follow-ups
- Needs stable clip index generation per upload batch.

---

## 2026-02-07

### Decision
Advanced export controls in MVP expose resolution, bitrate, fps, and codec.

### Why
User explicitly wants full practical control without hiding key quality/performance levers.

### Alternatives considered
- Resolution + bitrate only.
- Resolution + bitrate + fps only.

### Impact / follow-ups
- Requires safe defaults and guardrails to avoid invalid combinations.

---

## 2026-02-07

### Decision
Advanced edit priority is crop/reframe + zoom first, then audio controls; speed is deferred to v1.

### Why
Matches user value ranking while protecting timeline/risk.

### Alternatives considered
- Prioritize speed first.
- Require all advanced edits in MVP equally.

### Impact / follow-ups
- MVP implementation no longer blocks on speed scope.

---

## 2026-02-07

### Decision
MVP crop/zoom scope is static crop + simple zoom presets (no keyframed motion requirement).

### Why
Delivers useful framing control with lower implementation and stability risk.

### Alternatives considered
- Full keyframed zoom/pan in MVP.

### Impact / follow-ups
- Keyframed motion can be revisited after MVP stability.

---

## 2026-02-07

### Decision
Audio controls should support configurable depth: whole-clip mute and optional range mute.

### Why
Allows both simple and slightly advanced workflows without forcing complexity.

### Alternatives considered
- Whole-clip mute only.
- Full audio editing controls.

### Impact / follow-ups
- UI should progressively reveal range mute functionality.

---

## 2026-02-07

### Decision
Missing referenced files at upload time should be skipped while continuing other jobs, then reported.

### Why
Avoids blocking whole batch due to a few broken references.

### Alternatives considered
- Hard-block and require relink first.
- Ask interactively for each missing file at upload time.

### Impact / follow-ups
- Need end-of-run report with skipped item details.

---

## 2026-02-07

### Decision
Upload results should be presented both as a quick summary and a detailed report view.

### Why
Supports fast confirmation while preserving troubleshooting depth.

### Alternatives considered
- Summary-only UX.
- Detailed-only UX.

### Impact / follow-ups
- Detailed view should include retry actions where possible.

---

## 2026-02-07

### Decision
Detailed upload report supports both retry-all and retry-selected actions.

### Why
Provides fast recovery for common failures and precise control for edge cases.

### Alternatives considered
- Retry-all only.
- Retry-selected only.

### Impact / follow-ups
- Queue UI needs bulk and per-item retry controls.

---

## 2026-02-07

### Decision
MVP supports one connected YouTube account at a time.

### Why
Simplifies account UX and token handling.

### Alternatives considered
- Multi-account switching in MVP.

### Impact / follow-ups
- Add multi-account later if needed.

---

## 2026-02-07

### Decision
Update behavior should be configurable between notify-only and background-download-then-prompt modes.

### Why
User wants flexibility between conservative and convenience-focused update flows.

### Alternatives considered
- Notify-only only.
- Background-download only.
- Manual updates only.

### Impact / follow-ups
- Users can switch modes in settings.

---

## 2026-02-07

### Decision
Default update mode is `notify-only`.

### Why
Safer default for beta and less surprising behavior during active editing/upload sessions.

### Alternatives considered
- Default to background download + restart prompt.

### Impact / follow-ups
- Keep background mode available as opt-in in settings.

---

## 2026-02-07

### Decision
Release target is macOS + Windows with friend-beta first, and near-term distribution scope remains GitHub releases.

### Why
Matches immediate rollout reality with minimal distribution overhead.

### Alternatives considered
- Public release first.
- Manual file sharing only.

### Impact / follow-ups
- Post-beta public channel choices can be decided later based on beta evidence.

---

## 2026-02-07

### Decision
Core desktop runtime is Electron with TypeScript.

### Why
Fastest stable path for cross-platform desktop delivery plus mature ecosystem for updater/auth/integration needs.

### Alternatives considered
- Tauri + Rust.

### Impact / follow-ups
- Need careful packaging size/perf tuning during beta.

---

## 2026-02-07

### Decision
Packaging/release framework is `electron-builder`.

### Why
Mature cross-platform artifact/signing support and straightforward GitHub release integration.

### Alternatives considered
- `electron-forge`.

### Impact / follow-ups
- CI workflow should standardize around electron-builder outputs.

---

## 2026-02-07

### Decision
UI stack is React + TypeScript (Vite-based renderer build).

### Why
High development speed, broad ecosystem, and smooth fit with Electron renderer architecture.

### Alternatives considered
- Non-React desktop UI stacks.

### Impact / follow-ups
- Keep renderer/main process boundaries explicit for stability/security.

---

## 2026-02-07

### Decision
Persistence uses SQLite with Drizzle ORM.

### Why
Lean and practical for local-first desktop app data without Prisma overhead.

### Alternatives considered
- SQLite + Prisma.

### Impact / follow-ups
- Define migrations and typed schema early.

---

## 2026-02-07

### Decision
Media tooling uses bundled FFmpeg/FFprobe binaries per platform.

### Why
Zero external install requirements for users and predictable behavior across machines.

### Alternatives considered
- Requiring users to install FFmpeg manually.

### Impact / follow-ups
- Need cross-platform binary packaging and licensing notices.

---

## 2026-02-07

### Decision
Editing preview approach is proxy-first.

### Why
Improves responsiveness for large 4K footage on mixed hardware.

### Alternatives considered
- Full-resolution-only preview.

### Impact / follow-ups
- Need proxy generation lifecycle and cleanup policy.

---

## 2026-02-07

### Decision
Proxy generation strategy is lazy (on first preview access), not full pre-generation at import.

### Why
Avoids slowing import and reduces unnecessary processing for never-previewed assets.

### Alternatives considered
- Pre-generate all proxies during import.

### Impact / follow-ups
- Need per-asset proxy status and queue visibility in UI.

---

## 2026-02-07

### Decision
Beta diagnostics default to local logs with in-app export; no remote crash telemetry in MVP.

### Why
Matches privacy/cost simplicity preferences.

### Alternatives considered
- Add remote telemetry tooling (e.g., Sentry) in MVP.

### Impact / follow-ups
- Issue templates/log bundles must capture enough debug context.

---

## 2026-02-07

### Decision
CI/CD uses GitHub Actions for build and release automation.

### Why
Fits GitHub-centered distribution flow and reduces manual release overhead.

### Alternatives considered
- Manual local build/upload.

### Impact / follow-ups
- Need signing/notarization steps integrated into workflow.

---

## 2026-02-07

### Decision
Repository visibility is public from early stage.

### Why
Aligns with intended sharing/publishing direction and simplifies friend collaboration.

### Alternatives considered
- Private repo during beta.

### Impact / follow-ups
- Keep secrets/signing credentials out of repo and configure secure CI secrets.

---

## 2026-02-07

### Decision
Friend-beta bug reporting workflow is in-app log export plus GitHub Issues.

### Why
Balances low process overhead with enough diagnostic detail for debugging.

### Alternatives considered
- GitHub Issues only.
- External feedback form as primary channel.

### Impact / follow-ups
- Need one-click log export path and issue template guidance.

---

## 2026-02-07

### Decision
Run transcode/upload workloads in a separate local worker process (not inside Electron main process).

### Why
Improves stability and keeps UI/main process responsive during heavy media operations.

### Alternatives considered
- Execute FFmpeg/upload jobs directly in Electron main process.

### Impact / follow-ups
- Need robust IPC contract, worker lifecycle management, and crash recovery.

---

## 2026-02-07

### Decision
Worker model uses Electron utility process.

### Why
Keeps process isolation while staying native to Electron runtime and tooling.

### Alternatives considered
- Generic Node child-process worker.

### Impact / follow-ups
- Add watchdog/restart behavior for utility process failures.

---

## 2026-02-07

### Decision
Main <-> worker communication uses a typed RPC contract.

### Why
Safer and easier to maintain than ad-hoc event messaging for complex job workflows.

### Alternatives considered
- Event-message bus without typed RPC contract.

### Impact / follow-ups
- Define contract versioning and standardized error payloads.

---

## 2026-02-07

### Decision
Default job concurrency is 2 with reliability guardrails (auto-fallback to 1 when instability is detected).

### Why
Balances throughput and reliability based on user preference for speed when stable.

### Alternatives considered
- Always single-job execution.
- Fixed two-job execution without adaptive fallback.

### Impact / follow-ups
- Need retry/error heuristics to trigger fallback and clear user-visible state.

---

## 2026-02-07

### Decision
OAuth flow uses system browser plus localhost callback.

### Why
Reliable UX and simpler account consent flow for desktop apps.

### Alternatives considered
- Device-code flow.

### Impact / follow-ups
- Need local callback server handling and secure state/PKCE validation.

---

## 2026-02-07

### Decision
Application data is stored in app-managed directories under standard OS app-data locations.

### Why
Predictable storage behavior and fewer setup decisions for users.

### Alternatives considered
- First-run prompt asking users to choose root data location.

### Impact / follow-ups
- Need clear storage-location display and migration strategy for future overrides.

---

## 2026-02-07

### Decision
macOS/Windows builds must be signed/notarized from the first friend-beta release.

### Why
Reduces install friction and trust warnings for early testers.

### Alternatives considered
- Unsigned early beta builds.

### Impact / follow-ups
- CI pipeline must include signing/notarization secrets and release gates.

---

## 2026-02-07

### Decision
Color correction and stabilization are out of scope for MVP.

### Why
Keeps scope aligned with lightweight trip-archive editing.

### Alternatives considered
- Include pro-level edit features early.

### Impact / follow-ups
- Core editing pipeline remains simpler and more reliable.

---

## 2026-02-07

### Decision
UI design direction is clean cinematic / pro media tool.

### Why
Matches user preference for a high-trust, premium editing environment.

### Alternatives considered
- Rugged action-sport styling.
- Hybrid rugged/clean style.

### Impact / follow-ups
- Design system should prioritize compositional clarity, restrained visuals, and premium motion.

---

## 2026-02-07

### Decision
Default information density is visual-first/minimal.

### Why
Supports media-first workflows and reduces cognitive load during browsing/editing.

### Alternatives considered
- Dense table-heavy default.
- Density toggle as first default.

### Impact / follow-ups
- Add optional denser views later without changing primary UX.

---

## 2026-02-07

### Decision
Primary workspace layout is three-pane: left library, center preview/timeline, right inspector.

### Why
Standard pro-media mental model with fast navigation and low training cost.

### Alternatives considered
- Top-tab/single-column flow.
- Fully dockable floating panels.

### Impact / follow-ups
- Ensure pane resizing, keyboard navigation, and responsive behavior are robust.

---

## 2026-02-07

### Decision
Both light and dark themes are first-class; default theme is dark.

### Why
Dark is preferred for media work while preserving accessibility and preference flexibility.

### Alternatives considered
- Dark-only.
- Light-first default.

### Impact / follow-ups
- Theme parity must be validated across all high-priority views.

---

## 2026-02-07

### Decision
UI/UX quality bar is explicitly production-grade with polished motion; design polish is MVP-critical.

### Why
User explicitly prioritizes a "big-company quality" feel and repeat-use enjoyment.

### Alternatives considered
- Functional but low-polish MVP UI.

### Impact / follow-ups
- Add explicit motion/design QA and UX acceptance gates to MVP definition.

---

## 2026-02-07

### Decision
MVP advanced-edit cut is locked to static crop/reframe, simple zoom presets, and whole-clip mute. Audio range mute is optional and should defer to v1 if it threatens stability.

### Why
The user prioritized reliability and asked to avoid over-discussing low-stakes details, while still keeping meaningful editing beyond core trim/split/merge.

### Alternatives considered
- Include full audio-range controls as mandatory MVP scope.
- Defer all advanced edits to v1.

### Impact / follow-ups
- Implementation must prioritize isolation so advanced-edit failures cannot break core edit/export/upload.
- If range mute is deferred, document it clearly in release notes and `TASKS.md`.

---

## 2026-02-07

### Decision
After friend beta, the first public phase continues via GitHub releases plus a simple landing page. Broader channels are a later strategy review.

### Why
This preserves low operational overhead and quick iteration while still enabling public access once friend beta is stable.

### Alternatives considered
- Move directly to app stores after friend beta.
- Keep distribution friend-only for longer.

### Impact / follow-ups
- Release automation, signing/notarization, and update behavior should be optimized for GitHub-first distribution.
- Revisit broader distribution only after public preview usage data is available.

---

## 2026-03-05

### Decision
Adopt `pnpm` as the canonical package manager for local development and CI.

### Why
Install performance and lockfile determinism are better aligned with ongoing iteration and release reliability.

### Alternatives considered
- Continue with `npm`.
- Evaluate another package manager later.

### Impact / follow-ups
- CI workflows must use pnpm install/build/package commands.
- Repo should keep `pnpm-lock.yaml` as the single lockfile.

---

## 2026-03-05

### Decision
Consolidate active documentation around `README.md`, `DECISIONS.md`, `ARCHITECTURE.md`, and `TASKS.md`; archive MVP planning snapshots.

### Why
Most MVP planning scope is now implemented, and day-to-day work needs a lighter, current-state documentation surface.

### Alternatives considered
- Keep all planning docs in the repo root.
- Delete legacy docs entirely.

### Impact / follow-ups
- Historical docs are retained under `docs/archive/` for traceability.
- Agent guidance and onboarding references should point to active docs first.

---

## 2026-03-05

### Decision
Use typecheck-backed linting temporarily (`lint` delegates to `typecheck`) until a project-specific ESLint profile is introduced.

### Why
The repository lacked a working ESLint setup, and immediate release-candidate stabilization requires a deterministic validation gate.

### Alternatives considered
- Keep a broken ESLint command in scripts.
- Introduce a strict ESLint profile immediately and fix all findings in the same cycle.

### Impact / follow-ups
- Add a dedicated ESLint configuration in a follow-up once manual QA and stability priorities are complete.

---

## Pending decisions
- None blocking MVP implementation.
