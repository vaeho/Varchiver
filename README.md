# Varchiver

Desktop app for organizing snowboard/action footage, doing lightweight edits, and uploading directly to YouTube.

## Current State
- MVP implementation exists in code (Electron + React + SQLite + FFmpeg + YouTube upload pipeline).
- Current focus is release-candidate stabilization and manual QA.
- Package manager is `pnpm`.

## Active Docs
- `DECISIONS.md`: product and technical decisions log (source of truth).
- `ARCHITECTURE.md`: system and data-flow reference.
- `TASKS.md`: active execution tracker for the current cycle.
- `AGENTS.md`: coding-agent operating guide.

## Archived Planning Docs
- `docs/archive/PRODUCT_MVP_BASELINE.md`
- `docs/archive/PLAN_MVP_BASELINE.md`
- `docs/archive/TASKS_MVP_HISTORY_2026-03-05.md`

## Quick Start
```bash
pnpm install
pnpm dev
```

## Validation Commands
```bash
pnpm typecheck
pnpm lint
pnpm build
```

## Packaging
```bash
pnpm package:mac
pnpm package:win
```
