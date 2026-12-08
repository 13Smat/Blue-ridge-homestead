# Blue Ridge Homestead

A cozy idle browser game and a 2-week market test on itch.io and CrazyGames. You grow an empty NC mountain homestead: garden beds and chickens fill the pantry, customers in old pickups drive up to the roadside stand, and the money buys upgrades. Come back later for offline earnings, and catch the leaf-peeper rush in the fall colors.

**Visual hook: B, "Trail-map tabletop"** (chosen by Andy, 2026-12-08). The scene is a hand-drawn Blue Ridge Parkway trail map on a wooden table, with pop-up paper-craft homestead buildings and paper cars on the drawn road. See [docs/VISUAL-HOOKS.md](docs/VISUAL-HOOKS.md).

**Status:** the Vite app shell is in place. The simulation is not built yet. Work is tracked in [GitHub Issues](https://github.com/13Smat/Blue-ridge-homestead/issues) (one issue per ticket in [docs/TICKETS.md](docs/TICKETS.md)).

## Run

Install dependencies, then start the dev server:

```bash
npm install
npm run dev
```

`npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` are the local checks. `npm run build` writes `dist/` and exits with an error if `dist/index.html` points at a root-absolute or remote asset. A pull request runs the same checks and uploads `dist/` as a zip artifact.

## Docs

| File | What |
|---|---|
| [docs/DESIGN.md](docs/DESIGN.md) | Pillars, core loop, starting numbers, upgrades for the first ~30 min, offline earnings, season touch, save model, analytics events |
| [docs/VISUAL-HOOKS.md](docs/VISUAL-HOOKS.md) | Visual-hook decision (B) and the rejected alternatives A and C |
| [docs/STACK.md](docs/STACK.md) | Stack (Vite + React + TypeScript, DOM/SVG scene, pure TS sim), sim core shape, required unit tests |
| [docs/ANALYTICS.md](docs/ANALYTICS.md) | PostHog pick, portal rules, sign-ups |
| [docs/TICKETS.md](docs/TICKETS.md) | The 11 tickets with acceptance criteria and dependencies |
| [docs/LAUNCH-CHECKLIST.md](docs/LAUNCH-CHECKLIST.md) | itch, Feedback Friday, CrazyGames, GIF, measurement |
| [docs/balance/](docs/balance/) | Python tuning sandbox behind the numbers (`sim2.py`, `offline2.py`) |
| [docs/mockups/](docs/mockups/) | Concept mockups A, B and C (AI-generated, not final art) |

Scope guard: this test must not take time from the Number Ranch ship. Out of scope: mobile, Steam, monetization, ads, accounts, big art pass.

Coding agents: read [AGENTS.md](AGENTS.md) first.
