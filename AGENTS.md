# AGENTS.md

Blue Ridge Homestead is a cozy idle browser game (Vite + React + TypeScript) and a 2-week itch.io/CrazyGames test. The plan lives in `docs/`; start with `docs/DESIGN.md` and `docs/TICKETS.md`. Visual hook: **B, "Trail-map tabletop"** (Andy, 2026-12-08).

## Skills and style

- pstack is vendored under `.cursor/`. Cursor cloud agents load project skills from `.cursor/skills/**/SKILL.md` and subagents from `.cursor/agents/*.md`.
- Run `/setup-pstack` once at the beginning, before any other pstack work.
- Use `/poteto-mode` for all work in this repo. Read `.cursor/skills/poteto-mode/SKILL.md` before planning or editing.

## Tracking

- Work is tracked in GitHub Issues: https://github.com/13Smat/Blue-ridge-homestead/issues
- Only pick up issues labeled `stage:ready` unless Andy hands you one directly. `stage:blocked` means an earlier ticket must land first; `stage:backlog` means not scheduled.
- One ticket = one branch = one PR. Branch name: `<owner>/<ticket-slug>` (for example `cursor/scaffold-vite-react`).
- The PR body uses `Fixes #N` so the issue closes when the PR merges.
- Small commits with meaningful messages. Never force-push `main`.

## Proof, not review-only passes

- Before calling work done, run the real checks: typecheck, lint, tests and build. Paste the results in the PR. Reading the diff is not finishing the ticket.
- Every bug fixed gets a regression test.

## Architecture

- Sim code in `src/sim/` is pure: no React, no DOM, no `Date.now()` inside. Time and inputs are passed in, so the sim is deterministic and unit-testable, and offline earnings reuse the same `advance()`.
- Content (crops, upgrades, season windows, offline constants) lives in a content table so tuning is a data edit.
- Folders: `src/sim/` (pure), `src/ui/`, `src/scene/`, `src/platform/`.

## Safety

- The repo is public. No secrets in git. Andy adds GitHub Actions variables and secrets himself.
- No sign-ups, spending or posting on Andy's behalf.
