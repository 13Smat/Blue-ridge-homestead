# Build order: 11 tickets

Goal: playable build by the end of **week 1**, **week 2** for launch (itch, Feedback Friday, CrazyGames, GIF) and tuning.
One ticket = one branch = one PR. Branch naming `<owner>/<ticket-slug>`. Sizes are rough solo-dev estimates.

Visual hook: **B, "Trail-map tabletop"** (chosen by Andy, 2026-12-08). Tickets only depend on earlier tickets now.

| # | Ticket | Size | Depends on |
|---|---|---|---|
| 1 | Scaffold Vite + React + TS + Vitest + CI | 0.5 d | — |
| 2 | Pure sim core: production chain | 1 d | 1 |
| 3 | Upgrades, costs, unlocks + balance regression | 0.5–1 d | 2 |
| 4 | Save model (versioned) + offline earnings | 0.5–1 d | 2 |
| 5 | Anonymous analytics wrapper + events | 0.5 d | 1 (PostHog key from Andy) |
| 6 | Scene layout: trail-map tabletop (hook B) | 1 d | 1 |
| 7 | HUD + upgrade shop UI wired to sim | 1 d | 3, 6 |
| 8 | Leaf-peeper rush + morning fog | 0.5 d | 3, 6 |
| 9 | Welcome-back offline panel | 0.25 d | 4, 7 |
| 10 | Portal builds: relative paths, CrazyGames SDK basics, save adapter | 0.5 d | 4, 5 |
| 11 | Playtest, balance pass, GIF capture | 1 d | all |

Critical path: 1 → 2 → 3 → 4 → 5 (about 3 days of sim/save/analytics work). Tickets 1–5 can start in parallel with ticket 6.

---

## 1. Scaffold Vite + React + TS + Vitest + CI
**Acceptance**
- `npm run dev`, `npm run build`, `npm run test` work.
- `vite.config.ts` sets `base: './'`; built `index.html` references only relative assets.
- GitHub Actions runs typecheck, lint, Vitest and build on PRs; uploads `dist/` as a zip artifact.
- Folder split exists: `src/sim/` (pure), `src/ui/`, `src/scene/`, `src/platform/`.

## 2. Pure sim core: production chain
**Acceptance**
- `advance(state, seconds)` is pure and deterministic, 1 s fixed steps, integer ms timers, integer cents.
- Garden beds grow/harvest into pantry; pantry cap respected; hens lay eggs.
- Customers arrive on a timer, buy up to 2 items, most valuable first.
- Tests 1, 4, 5 from STACK.md pass. No React/DOM imports in `src/sim/`.

## 3. Upgrades, costs, unlocks + balance regression
**Acceptance**
- All upgrades from DESIGN.md §4 in a content table with cost ladders.
- `buy()` rejects unaffordable or locked purchases.
- Crop unlocks (corn, squash) and sawmill → crate runner gating work.
- Scripted greedy-buyer test: first purchase ≤ 75 s; sawmill between 25 and 35 min.

## 4. Save model (versioned) + offline earnings
**Acceptance**
- `SaveV1` schema, `version` field, ordered migrations, corrupt/newer save → backup + fresh start.
- `SaveStore` interface with `localStorage` adapter; autosave every 10 s, on hidden, on pagehide.
- `computeOffline()` per DESIGN.md §5 (10% efficiency, 2 h + 1 h/Root Cellar cap, 120 s minimum, clock-backwards → 0).
- Tests 7, 8, 9, 10 from STACK.md pass.

## 5. Anonymous analytics wrapper + events
**Acceptance**
- `analytics.ts` with `track(event, props)`; provider = PostHog with `persistence: 'localStorage'`, no autocapture, no recording; no-op when no key or opted out.
- `anonId` generated once and stored in `brh.anon` with `firstSeenAt`.
- Events from DESIGN.md §8 fire with `portal`, `build`, `hook`. The `hook` property is `"B"` (the chosen trail-map tabletop).
- Heartbeat every 30 s only while visible.
- Opt-out toggle in settings.
- Unit test: `days_since_first_seen` computed on local calendar days.

## 6. Scene layout: trail-map tabletop (hook B)
Reference: [VISUAL-HOOKS.md](VISUAL-HOOKS.md) option B and [mockups/hook-b-trail-map-diorama-sm.jpg](mockups/hook-b-trail-map-diorama-sm.jpg).
**Acceptance**
- The whole scene is a hand-drawn Blue Ridge Parkway trail map lying on a wooden table: aged paper background, hand-drawn contour lines, a winding drawn road ("Blue Ridge Parkway"), and tabletop props at the edges (pencil, coffee mug, compass, legend) kept out of the play area.
- The homestead pieces are pop-up paper-craft buildings standing on the map, placed along the road:
  - garden beds (one per owned bed, up to 6),
  - chicken coop with hens,
  - sawmill, shown only when built,
  - roadside stand beside the road.
- Paper cars arrive along the drawn road and pull up to the stand, following a motion path (`offset-path` or keyframed waypoints).
- UI and counters look like stamped map labels.
- Laid out for 16:9 and readable at 821×462 and 1920×1080 (CrazyGames iframe sizes): buildings, road and cars stay distinguishable, and text stays legible on the paper texture. Keep the map uncluttered so it doesn't read as a busy overhead farm.
- DOM + SVG + CSS only. Placeholder SVG/CSS art only; no art pass.

## 7. HUD + upgrade shop UI wired to sim
**Acceptance**
- Money counter, pantry/egg counts, $/min, styled as stamped map labels (hook B).
- Upgrade list with cost, effect, level, disabled state when unaffordable/locked; opens from an "Upgrades" stamp/button in a corner of the map and doesn't cover the road and stand.
- Click a bed on the map to change crop (free).
- The HUD and shop sit over the trail-map scene without making it unreadable at 821×462.
- Sim ticks via a single loop that calls `advance` with real elapsed seconds (timestamp-based, so background-tab throttling doesn't slow the sim while visible-time tracking stays honest).

## 8. Leaf-peeper rush + morning fog
**Acceptance**
- `seasonClock` advances with online + credited offline time.
- Rush active 20:00–25:00 of each 30-min season day: customer rate ×2, the map's drawn forests and ridges take on a warm fall-color tint (the tint applies to the trail map, not the UI text), more paper cars on the road, and a stamped banner "Leaf-peepers on the Parkway!".
- Morning fog overlay when local hour is 05:00–08:59: a soft fog layer drifts across the trail-map scene, lifts over ~60 s, visual only.
- Tests for the rush window (test 6 in STACK.md).

## 9. Welcome-back offline panel
**Acceptance**
- On load, if away ≥ 120 s, show "While you were away (Xh Ym): +$Z" with a Collect button.
- Fires `brh_offline_return`.
- Never shows on a fresh save.

## 10. Portal builds: relative paths, CrazyGames SDK basics, save adapter
**Acceptance**
- `VITE_PORTAL` flag produces itch / crazygames / standalone builds from one codebase.
- CrazyGames build loads the HTML5 SDK, calls `gameplayStart()` when playable, uses the Data-module save adapter when available, has no external links and no custom fullscreen button.
- Built zip has `index.html` at the root, ≤ 1,000 files, well under 50 MB.
- Manual check: zip runs from itch's embed preview and CrazyGames preview tool.

## 11. Playtest, balance pass, GIF capture
**Acceptance**
- Two internal play sessions of 30 min; compare purchase timing to DESIGN.md §4 timeline; adjust content table only.
- Check offline payout feels good but doesn't skip content.
- Record one 15 s GIF: empty lot → garden + hens → car at stand → fall-color rush.
- Bug list triaged; every bug fixed gets a regression test.
