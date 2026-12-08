# Blue Ridge Homestead: Design (2-week browser test)

Status: **plan only, nothing built.**

Visual hook: **B, "Trail-map tabletop"**, chosen by Andy on 2026-12-08. The game is a hand-drawn Blue Ridge Parkway trail map on a wooden table, with the homestead pieces as pop-up paper-craft buildings and paper cars driving the drawn road to the stand. Rejected: A, "Window on the Ridge" strip, and C, "Weather diorama". See [VISUAL-HOOKS.md](VISUAL-HOOKS.md).

Numbers below come from a tuning sandbox
(`balance/sim2.py`, `balance/offline2.py`). Treat them as starting values for the first playtest, not final balance.

Scope guard: this is a market test. It must not take time from the Number Ranch ship.
Target is a playable build in about 1 week, with week 2 for launch and tuning.

---

## 1. Pillars

1. **Watch it grow.** The homestead keeps working when you're not clicking. Every few seconds something visibly happens: a bed ripens, a hen lays, a car pulls up to the stand.
2. **One chain, readable at a glance.** Garden + chickens → pantry → roadside stand → money → upgrades. If a player can't tell where the money comes from in 10 seconds, the layout failed.
3. **A reason to come back tomorrow.** Offline earnings plus a "next goal" (sawmill, squash) that's just out of reach at the end of session one.
4. **Blue Ridge, not generic farm.** A hand-drawn Parkway trail map, contour-line ridges, morning fog, leaf-peeper season and old pickups on the drawn road. The flavor supports the hook; it isn't the hook.
5. **Small and boring tech.** Pure simulation, local save, no backend, no accounts.

## 2. Core loop

```
garden beds ─┐
             ├─► pantry (capped) ─► roadside stand ─► customers buy ─► money ─► upgrades ─┐
chickens ────┘                                                                            │
     ▲────────────────────────────────────────────────────────────────────────────────────┘
```

- **Garden beds** grow a crop and auto-harvest into the **pantry** when ripe. Beds regrow on their own.
- **Hens** lay eggs straight into the pantry's egg slot (eggs are never capped in the MVP).
- **Customers** arrive at the stand on a timer. Each customer buys up to **2 items**, always the most valuable item in stock (eggs > squash > corn > beans).
- **Money** buys upgrades. There is no fail state and no timer pressure.

Player verbs (all optional, nothing needs clicking to progress):
- Buy upgrades / new beds / unlock crops (the main verb).
- Click a bed to change its crop (free, resets that bed's timer). Before the crate runner is built, new crops don't spread to old beds automatically.
- Click the "Welcome back" panel to collect offline earnings.

## 3. Starting numbers

### Producers

| Producer | Start | Output | Unit sell price | Notes |
|---|---|---|---|---|
| Garden bed (green beans) | 1 bed | 2 beans every 20 s | $1 | regrows |
| Hens | 2 hens | 1 egg per hen every 60 s (2 eggs/min) | $3 | |
| Pantry | cap 60 produce | | | crops stop harvesting when full; hens unaffected |

Starting income is about **$12/min** (≈$6 beans + ≈$6 eggs), so the first $10 bed lands at about **1:00**.

### Crops

| Crop | Unlock cost | Grow time | Yield per harvest | Price | Value/min per bed |
|---|---|---|---|---|---|
| Green beans | start | 20 s | 2 | $1.00 | 6.0 |
| Corn | $75 | 40 s | 5 | $1.50 | 11.2 |
| Squash | $320 (needs sawmill) | 60 s | 9 | $2.00 | 18.0 |

### Customers (roadside stand)

- Base: one customer every **6 s**, each buying up to **2 items** → 20 items/min of demand at the start.
- The stand is the **bottleneck lever**: early on demand exceeds supply; by minute 15–20 supply passes demand and the pantry fills up, which pushes the player toward stand upgrades (Parkway Traffic, Hand-painted Sign).

## 4. Upgrades and the first ~30 minutes

Cost of level *n* (0-based) = `round(base × growth^n)`.

| Upgrade | Effect per level | Base | Growth | Max | Cost ladder |
|---|---|---|---|---|---|
| New garden bed | +1 bed (max 6 beds) | $10 | ×2.0 | 5 extra | 10, 20, 40, 80, 160 |
| Parkway Traffic | +25% customer rate | $20 | ×1.6 | 8 | 20, 32, 51, 82, 131, 210, 336, 537 |
| More Hens | +1 hen | $25 | ×1.6 | 6 | 25, 40, 64, 102, 164, 262 |
| Rich Soil | +15% crop speed | $30 | ×1.65 | 6 | 30, 50, 82, 135, 222, 367 |
| Nest Boxes | +20% egg rate | $45 | ×1.8 | 5 | 45, 81, 146, 262, 472 |
| Root Cellar | +1 h offline cap | $60 | ×2.0 | 3 | 60, 120, 240 |
| Hand-painted Sign | +25% sale price | $70 | ×2.0 | 4 | 70, 140, 280, 560 |
| Corn (crop unlock) | unlocks corn | $75 | — | 1 | 75 |
| **Sawmill** (build) | pantry cap ×2; unlocks crate runner and squash | $150 | — | 1 | 150 |
| Crate Runner (needs sawmill) | +20% customer rate; auto-plants the best unlocked crop in every bed | $120 | — | 1 | 120 |
| Squash (crop unlock, needs sawmill) | unlocks squash | $320 | — | 1 | 320 |

### Simulated purchase timeline (greedy buyer, checks every 3 s)

| Time | Bought | Cost |
|---|---|---|
| 1:01 | New garden bed (2 beds) | $10 |
| 2:13 | New garden bed (3) | $20 |
| 3:07 | Parkway Traffic 1 | $20 |
| 4:10 | More Hens (3) | $25 |
| 5:16 | Rich Soil 1 | $30 |
| 6:25 | Parkway Traffic 2 | $32 |
| 7:43 | New garden bed (4) | $40 |
| 8:52 | More Hens (4) | $40 |
| 10:04 | Nest Boxes 1 | $45 |
| 11:19 | Rich Soil 2 | $50 |
| 12:37 | Parkway Traffic 3 | $51 |
| 13:58 | Root Cellar 1 | $60 |
| 15:25 | More Hens (5) | $64 |
| 16:52 | Hand-painted Sign 1 | $70 |
| 18:10 | Corn unlocked | $75 |
| 19:22 | New garden bed (5) | $80 |
| 20:13 | Nest Boxes 2 | $81 |
| 20:46 | Rich Soil 3 | $82 |
| 21:22 | Parkway Traffic 4 | $82 |
| 22:01 | More Hens (6) | $102 |
| 22:55 | Root Cellar 2 | $120 |
| 23:52 | Parkway Traffic 5 | $131 |
| 24:58 | Rich Soil 4 | $135 |
| 26:19 | Hand-painted Sign 2 | $140 |
| 27:31 | Nest Boxes 3 | $146 |
| 28:46 | **Sawmill built** | $150 |
| 29:46 | Crate Runner | $120 |

After 30 minutes: squash ($320) is the visible next goal. In the sandbox it lands around **43 min** of active play, or on day 2 with offline earnings. Most upgrade tracks max out around 50 min of active play, so the test build has roughly an hour of content. That's enough for the ">10 minutes played" metric without a content pass.

Pacing targets to check in playtest:
- First purchase ≤ 75 s.
- A purchase available about every 60–90 s for the whole first 30 min.
- Something new (crop, building) at about 18 min (corn) and about 29 min (sawmill).

## 5. Offline earnings

**Rule:** when the player returns, credit a fraction of the time away, capped.

```
away      = clamp(now - save.lastSeenAt, 0, ∞)     # negative (clock set back) => 0
counted   = min(away, offlineCapHours × 3600)
credited  = counted × OFFLINE_EFFICIENCY            # 0.10
state'    = advance(state, credited)                # same pure sim as online play
payout    = state'.money - state.money (+ pantry/egg deltas kept)
```

- `OFFLINE_EFFICIENCY = 10%`.
- `offlineCapHours = 2 + 1 × Root Cellar level` → 2 h / 3 h / 4 h / 5 h.
- Show the "While you were away…" panel only if `away ≥ 120 s`.
- The season clock (section 6) also advances by `credited`, so offline time can't skip past the leaf-peeper rush unfairly, and can't farm it either.
- Implementation: offline uses the **same `advance()`** as online, stepped in 1 s ticks. Max credited time is 5 h × 10% = 30 min = 1,800 steps, which is instant. No closed-form math, so online and offline can't drift apart.

Sandbox results (earnings expressed as minutes of online play at that state):

| State when leaving | Online $/min | Away 15 min | Away 1 h | Away 2 h+ (capped) |
|---|---|---|---|---|
| After 10 min of play | $38 | $56 (1.5 min) | $228 (6 min) | $478 (12.6 min) |
| After 30 min of play | $143 | $212 (1.5 min) | $857 (6 min) | $1,717 (12 min) |

So an overnight absence pays about **12 minutes of play**, enough for 4–6 upgrades. It's a nice welcome, but it doesn't skip the content. With Root Cellar maxed (5 h cap) the overnight payout is about 30 minutes of play. Tune after the first playtest if day-2 return looks weak.

Edge cases to test:
- Clock moved backwards → 0 payout.
- Clock moved far forward → capped.
- Away < 2 min (refresh) → no panel.
- Save missing/corrupt → new game, no payout.

## 6. Season / weather touch: "Leaf-peeper rush" + morning fog

One touch, two layers, both cheap:

1. **Gameplay: Leaf-peeper rush.** The homestead runs on a 30-minute "season day" (`seasonClock`, advanced by online time and credited offline time).
   - From **20:00 to 25:00** of each season day, the map's drawn forests and ridges take on a warm orange/red fall-color tint and a stream of leaf-peeper cars arrives: **customer rate ×2**.
   - A small banner reads "Leaf-peepers on the Parkway!"
   - In session one this lands around minute 20, right when the stand starts to bottleneck, so it feels like relief. It repeats every 30 min of play, so day-2 players see it again.
2. **Ambient (visual only): morning fog.** If the player's **local clock** is between 05:00 and 08:59, low fog drifts across the trail-map scene and slowly lifts over the first ~60 s of the session. No gameplay effect. It uses the real Blue Ridge morning-fog cue and makes screenshots/GIFs distinctive.

Both are data-driven (`seasonClock` thresholds in a content table), so neither depends on the visual hook.

## 7. Save model

- Storage: `localStorage` behind a tiny `SaveStore` interface (`load(): string | null`, `save(s: string)`), so the CrazyGames Data module (`window.CrazyGames.SDK.data`, same API as localStorage) can replace it on that portal without touching game code.
- Key: `brh.save`. Written every 10 s, on `visibilitychange → hidden`, and on `pagehide`.
- Versioned, with migrations run in order.

```ts
type SaveV1 = {
  version: 1;
  lastSeenAt: number;          // epoch ms, wall clock, only for offline calc
  seasonClock: number;         // seconds of homestead time (online + credited offline)
  money: number;               // integer cents internally to avoid float drift
  pantry: { beans: number; corn: number; squash: number };
  eggs: number;
  beds: Array<{ crop: "beans" | "corn" | "squash"; progress: number }>; // progress in ms
  hens: number;
  levels: Record<UpgradeId, number>;
  unlockedCrops: Array<"beans" | "corn" | "squash">;
  built: { sawmill: boolean; crateRunner: boolean };
  settings: { muted: boolean; analyticsOptOut: boolean };
};

type AnalyticsId = {          // separate key: brh.anon
  anonId: string;              // crypto.randomUUID(), never tied to identity
  firstSeenAt: number;
  sessions: number;
};
```

Rules:
- Unknown/newer `version` → keep a backup copy under `brh.save.bak` and start fresh rather than crash.
- Corrupt JSON → same.
- Multiple tabs: on `storage` event for `brh.save`, the newer `lastSeenAt` wins; show "Playing in another tab" in the older tab. (Cheap guard; skip if it costs more than an hour.)

Portal caveat: itch and CrazyGames run the game in a cross-site iframe. Storage there is partitioned per top-level site but persists across visits to the same portal, so saves and the anonymous ID survive day to day on each portal separately. A player who plays on both itch and CrazyGames counts as two players. That's acceptable for the test. CrazyGames recommends its Data module for progress; the adapter above covers it (enable "Progress Save" in the CrazyGames submission form, or the module throws `dataModuleDisabled`).

## 8. Analytics events

Anonymous only: a random `anonId` in localStorage, no names, no emails, no fingerprinting, no session recording, no autocapture. Every event carries `portal` (`itch` | `crazygames` | `standalone`), `build`, `hook` (the visual hook; default `"B"`, the chosen trail-map tabletop).

| Event | When | Key properties | Used for |
|---|---|---|---|
| `brh_session_start` | game becomes playable | `days_since_first_seen`, `is_returning_next_day`, `session_index`, `local_hour` | unique players, **D1** |
| `brh_heartbeat` | every 30 s while the page is visible | `visible_seconds` | **session length** |
| `brh_session_end` | `pagehide` / hidden > 60 s | `visible_seconds` | session length (best effort) |
| `brh_first_purchase` | first upgrade bought | `seconds_since_start` | onboarding check |
| `brh_upgrade_purchased` | each purchase | `upgrade_id`, `level`, `cost` | balance |
| `brh_unlock` | corn / sawmill / crate runner / squash | `what`, `seconds_since_start` | progression funnel |
| `brh_offline_return` | welcome-back panel shown | `away_seconds`, `credited_seconds`, `payout` | D1 hook strength |
| `brh_leaf_rush_seen` | rush starts while visible | — | did players see the touch |

Metric mapping:
- **Unique players** = distinct `anonId` with `brh_session_start`.
- **Played > 10 min** = players whose summed `visible_seconds` across all sessions > 600.
- **D1** = players with a `brh_session_start` where `days_since_first_seen == 1` (local calendar day of the player), divided by all players. Cross-check with the analytics tool's retention chart.
- **Follows** = itch.io follower count on the game page (platform-side, no code).

See `ANALYTICS.md` for the tool choice.

## 9. Out of scope (for this test)

Mobile layout, Steam, monetization, ads, accounts/cloud saves, sound beyond a few optional CC0 cues, multiple seasons, prestige, big art pass.
