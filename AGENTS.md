# AGENTS

Implementation guide for coding agents working on Varchiver.

## Mission
Build a production-quality desktop app for snowboard/action trip footage that is fast to use, reliable on large 4K media, and enjoyable to use repeatedly. Keep scope disciplined to MVP decisions already captured in project docs.

## Read First (in order)
1. `README.md`
2. `DECISIONS.md`
3. `ARCHITECTURE.md`
4. `TASKS.md`
5. `docs/archive/PRODUCT_MVP_BASELINE.md` and `docs/archive/PLAN_MVP_BASELINE.md` (historical context)

If documents conflict, use this precedence:
1. `DECISIONS.md` (highest authority)
2. `ARCHITECTURE.md`
3. `TASKS.md`
4. `README.md`
5. archived baseline docs

## Non-Negotiable Product Constraints
- Desktop-first on macOS and Windows.
- One operator workflow for MVP.
- YouTube is hosting/sharing layer.
- Default upload visibility is `Unlisted`.
- No mandatory ongoing cloud hosting/storage costs.
- Never delete original source footage automatically.
- UI/UX quality must be production-grade, not prototype-level.

## Locked MVP Scope
- Trip organization with minimal structure: `Raw` and `Highlights`.
- Multi-source import (files/folders/removable media/phone-exported files).
- Global storage mode setting, default `reference-in-place`.
- Core edits: trim, split, clip extraction, reorder, merge.
- Export presets + advanced controls:
  - `High`: 4K source target, 45 Mbps, H.265, preserve fps.
  - `Balanced`: 4K source target, 24 Mbps, H.265, preserve fps.
  - `Smaller/Faster`: 1080p default for 4K source, 12 Mbps, H.264, fps cap 60.
  - default container: MP4.
  - automatic H.265 -> H.264 fallback with non-blocking notice.
- Upload preflight with editable metadata (description default empty).
- Playlist auto-create by trip (default on, configurable).
- Playlist naming default `Date - TripName` with date fallback.
- Missing-reference upload behavior: skip and continue, then report.
- Completion UX: quick summary + detailed report with retry-all and retry-selected.
- Advanced edits for MVP:
  - required: static crop/reframe, simple zoom presets, whole-clip mute.
  - optional: range mute only if stable; otherwise defer to v1.
- Explicitly out of MVP: speed control, color correction, stabilization.

## Locked Tech Baseline
- Electron + TypeScript.
- React + TypeScript renderer with Vite.
- SQLite + Drizzle ORM.
- Bundled FFmpeg/FFprobe per platform.
- Proxy-first playback with lazy proxy generation.
- Separate Electron utility-process worker for transcode/upload jobs.
- Typed RPC between main and worker.
- Default job concurrency 2 with auto-fallback to 1 on repeated instability.
- OAuth via system browser + localhost callback with PKCE/state.
- App-managed data directories in standard OS app-data locations.
- CI/CD via GitHub Actions.
- Distribution via GitHub Releases (friend beta + first public phase).
- Signed/notarized builds from first friend beta.

## UX and Design Quality Bar
Treat UX polish as MVP scope, not cleanup work.

Required standards:
- Build and enforce a design token system early (type, color, spacing, elevation, radius, motion).
- Maintain dark default and full light-theme parity.
- Use a stable three-pane shell: `Library | Canvas | Inspector`.
- Deliver meaningful motion for navigation, queue/progress state, media actions, and panel transitions.
- Avoid generic, template-like, or placeholder UI.
- Ensure consistency across loading, empty, error, and success states.

Definition of quality:
- The app should feel like a production media product with intentional visual hierarchy, smooth interaction feedback, and coherent animation behavior.

## Implementation Workflow
- Work from `TASKS.md` as the active plan, and use archived baseline docs only for historical scope context.
- For each story/task:
  - implement
  - test locally
  - update `TASKS.md` tracker status/checklists/notes
  - update docs if behavior/scope changed
  - record any product/tech decision change in `DECISIONS.md`
- Do not silently change locked decisions.

When a deviation is necessary:
1. Add a new entry in `DECISIONS.md` (decision, why, alternatives, impact).
2. Update affected sections in `ARCHITECTURE.md` and `TASKS.md`, and revise `README.md` when onboarding guidance changes.
3. Call out migration or user-facing impact in PR notes.

## TASKS.md Tracking Discipline
- Treat `TASKS.md` as the source of truth for execution progress.
- When starting a story:
  - set story `Status` to `IN_PROGRESS`
  - set `Assignee`
  - update `Last Updated`
- As work lands:
  - check off completed task IDs and acceptance IDs
  - append short dated entries in `Progress Notes` describing what changed
- If blocked:
  - set `Status` to `BLOCKED`
  - add blocker reason and unblock condition in `Progress Notes`
- If deferred:
  - set `Status` to `DEFERRED`
  - move remaining scope to next milestone/v1 and reference the decision in `DECISIONS.md`
- Before opening/updating a PR:
  - ensure `TASKS.md` reflects exact current state
  - update the top `Progress Snapshot` table for affected epics/stories
- A story can be set to `DONE` only when all acceptance checklist items are checked.

## Testing and Validation Gates
Minimum before marking MVP story complete:
- Functional:
  - import, edit, export, upload workflow works end-to-end.
  - settings persist and affect future runs.
- Reliability:
  - interrupted jobs recover.
  - failed uploads retain artifacts for retry.
  - missing references are skipped without queue collapse.
- Quality:
  - UI meets production polish bar in core flows.
  - dark/light parity checks pass for touched screens.
- Platform:
  - macOS + Windows smoke validation for touched areas.

## Security and Privacy Rules
- Use minimal OAuth scopes required for upload + playlist features.
- Store tokens in OS secure storage; never in plain text project data.
- Keep upload visibility explicit and safe by default.
- Cleanup applies only to generated export artifacts after confirmed successful upload.

## Delivery and Repo Hygiene
- Keep commits focused and atomic.
- Prefer small PRs aligned to a story or coherent sub-story.
- Include screenshots or short videos for major UI changes.
- Include a short validation checklist in PR description.
- If branch naming conventions are used, prefer `vaeho/<short-topic>`.

## Git Workflow and Commit Cadence
- Create a feature branch before coding; use prefix `vaeho/`.
- Commit at least once per completed sub-task with passing local checks.
- If a sub-task runs long, commit checkpoint progress at least every 60-90 minutes.
- Prefer commits sized for easy review (roughly <=300 changed lines when practical).
- Avoid bundling unrelated changes in one commit.
- Run relevant tests/lint/build checks before each commit.
- Use clear commit messages in Conventional Commit style when possible:
  - `feat(import): add multi-source picker`
  - `fix(upload): retry skipped jobs correctly`
  - `refactor/ux`, `test`, `docs`, `chore` as appropriate
- At the end of each work session, push branch and leave a short progress note in PR/summary.

## PR Acceptance Checklist
- Matches current `DECISIONS.md` and `ARCHITECTURE.md`.
- `TASKS.md` is fully updated (status, checkboxes, notes, snapshot) for included work.
- Adds/updates tests for new behavior.
- Handles failure states, not only happy path.
- Preserves original files and user data safety.
- Maintains UI polish and theme parity.
- Updates docs when scope/behavior changed.

## Anti-Patterns to Avoid
- Shipping unstable advanced features that break core flow.
- Letting animation polish slip to a vague "later pass".
- Hiding important quality/compression behavior from users.
- Overcomplicating MVP with pro-NLE scope.
- Introducing cloud dependencies that create recurring cost pressure.
