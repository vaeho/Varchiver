# TASKS

This tracker covers active post-MVP stabilization work.

## Progress Snapshot

| Track | Status | Notes |
|---|---|---|
| RC1 Stability and Tooling | IN_PROGRESS | Proxy reliability hardening, validation cleanup, and pnpm migration |
| RC1 Manual QA | NOT_STARTED | Run full import -> edit -> export -> upload smoke pass on desktop builds |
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
- Status: `NOT_STARTED`
- Priority: `P1`
- Last Updated: `2026-03-05`
- Assignee: `Unassigned`

Task Checklist:
- [ ] Run end-to-end manual smoke workflow on macOS build.
- [ ] Run end-to-end manual smoke workflow on Windows build.
- [ ] Consolidate feature branch into release baseline branch.
- [ ] Tag and publish candidate build for friend testing.

Acceptance Checklist:
- [ ] Manual QA checklist completed with no P0 blockers.
- [ ] Branch baseline is consolidated and ready for ongoing iteration.
