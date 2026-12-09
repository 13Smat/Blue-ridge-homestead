# Stack recommendation

## Pick: Vite + React + TypeScript, scene in DOM/SVG/CSS, pure TS sim core, Vitest

| Layer | Choice | Why |
|---|---|---|
| Build | **Vite** (`base: './'`) | Andy's home turf. Relative base makes the same `dist/` work in the itch iframe, the CrazyGames iframe and a standalone host. Output is tiny (well under CrazyGames' 50 MB initial limit; aim < 5 MB). |
| UI | **React 19 + TypeScript** | Upgrade shop, HUD, welcome-back panel, settings. Fast to build for a senior React dev. |
| Scene | **DOM + SVG + CSS animations** | For hook B (trail-map tabletop, chosen 2026-12-08) the scene is a paper-textured map background, SVG contour lines and ~10 paper-cutout pieces. CSS transforms/keyframes handle fog, hens and cars (cars follow the drawn road via `offset-path`) on the compositor. No engine, no asset pipeline, easy to inspect in DevTools. |
| Sim | **Pure TypeScript module `src/sim/`** with no React, no DOM, no `Date.now()` inside | Deterministic and unit-testable. Offline earnings reuse the same function. |
| Tests | **Vitest** (+ Testing Library only for a couple of UI smoke tests) | Same toolchain as Vite. |
| State bridge | Small store (React `useSyncExternalStore` over a plain object) | Avoids adding Zustand/Redux for one screen. |
| Save | `SaveStore` interface → `localStorage` adapter; CrazyGames Data-module adapter later | See DESIGN.md §7. |
| Analytics | Thin `analytics.ts` wrapper around one provider | Swap provider without touching game code. |
| CI | GitHub Actions: typecheck, lint, Vitest, build, upload `dist/` zip artifact | The zip artifact is what gets uploaded to itch/CrazyGames. |

### Why not PixiJS / canvas
- Nothing in the MVP needs many moving sprites, physics, or a camera. PixiJS adds ~100+ KB and a render loop to learn/debug.
- DOM/SVG keeps text crisp at every iframe size, which matters for CrazyGames' readability checks.
- Revisit only if the scene needs many moving sprites or particle effects (the rejected option C would have).

## Sim core shape

```ts
// src/sim/types.ts
export type GameState = { /* SaveV1 fields minus metadata */ };

// src/sim/advance.ts  — pure, deterministic
export function advance(state: GameState, seconds: number): GameState;   // fixed 1 s steps internally
export function buy(state: GameState, id: UpgradeId): GameState;          // no-op if unaffordable/locked
export function setBedCrop(state: GameState, bed: number, crop: CropId): GameState;

// src/sim/offline.ts
export function computeOffline(state: GameState, lastSeenAt: number, now: number):
  { state: GameState; awaySeconds: number; creditedSeconds: number; payout: number };

// src/sim/rates.ts — derived values for UI (e.g. "$/min")
```

Rules:
- Fixed-step 1 s ticks. Timers stored as integer milliseconds; money as integer cents. No floating drift between online and offline.
- No randomness in the MVP. If any is added later, pass a seeded PRNG in.
- Content (crop table, upgrade table, season windows, offline constants) lives in `src/sim/content.ts` so tuning is data edits.

### Unit tests that must exist (Vitest)
1. Starting income ≈ $12/min (±10%).
2. First affordable purchase happens within 75 s of simulated time.
3. Upgrade cost ladders match the table in DESIGN.md.
4. Pantry cap: crops stop adding when full; hens still lay.
5. Customer buys the most valuable item first, max 2 per customer.
6. Leaf-peeper window: customer rate ×2 between 20:00 and 25:00 of the season day, normal outside.
7. Offline: 15 min away, 1 h away, 24 h away → payouts match the table; cap respected per Root Cellar level.
8. Offline: clock moved backwards → 0; `away < 120 s` → no panel.
9. Offline equals online: `advance(s, 600)` equals 600 one-second `advance(s, 1)` calls.
10. Save: round-trip serialize/parse; migration from v1; corrupt JSON → fresh save + backup.
11. Balance regression: scripted greedy buyer reaches sawmill between 25 and 35 min (port of `balance/sim2.py`).

## Portal build flags
One codebase, build-time flag `VITE_PORTAL=itch|crazygames|standalone`. Empty, missing, and unknown values build as standalone.
- `crazygames` loads `https://sdk.crazygames.com/crazygames-sdk-v3.js`. It calls `init()` when that function exists. It calls `gameplayStart()` when the homestead is playable, and `gameplayStop()` when the tab is hidden. Saves use the Data module when that module is available.
- `itch` and `standalone`: `localStorage` saves. These builds do not load the SDK.
- All three keep relative asset paths (`base: './'`). Analytics sends the `portal` super-property on every build.

`npm run build:itch`, `npm run build:crazygames`, and `npm run build:standalone` write `portal-build/<portal>/`. `npm run package:portals` zips each of those builds with `index.html` at the zip root. `npm run build` does not set `VITE_PORTAL` and writes the standalone build to `dist/`. Upload steps are in [Upload portal builds](PORTAL-UPLOAD.md).
