# Launch checklist (week 2)

Timeline suggestion: build Mon–Fri of week 1 → itch page + Feedback Friday in week 2 → CrazyGames submission → GIF everywhere. Count the 2-week measurement window from the **first public post**.

All posting, submitting and account creation is **Andy's**. Nothing here gets posted by an agent without his explicit OK.

## 0. Pre-launch
- [x] Hook chosen: **B, "Trail-map tabletop"** (Andy, 2026-12-08).
- [ ] Trail-map scene built (ticket 6).
- [ ] CI green; balance regression passes.
- [ ] Analytics verified end-to-end on a preview build: events show up in PostHog with a stable `anonId` across two days (use two browser profiles / change the clock in a test build).
- [ ] Save survives reload, tab close, next day; offline panel shows correct payout.
- [ ] Works in Chrome, Firefox, Safari desktop at 821×462, 1280×720, 1920×1080.
- [ ] Settings has the anonymous-stats notice + opt-out.
- [ ] Decide the AI disclosure text (see Reddit below). The concept mockups in this plan were AI-generated; if any shipped art or store art is AI-generated, disclose it.

## 1. itch.io page
- [ ] Create project: Kind of project = **HTML**. Pricing: free (optionally "No payments" / donations off; no monetization in scope).
- [ ] Upload the build as a **ZIP with `index.html` at the zip root** (file names are case-sensitive). Limits: ≤ 1,000 files, ≤ 500 MB extracted.
- [ ] Embed options: **Embed in page**, viewport **1280×720** (16:9); the trail-map scene (hook B) is laid out for 16:9. Turn on the **Fullscreen button**. "Click to play" can stay on.
- [ ] Cover image **630×500** (315:250 ratio). 3–5 screenshots. Animated GIF allowed as cover/screenshot (practical upload limit ~3 MB).
- [ ] Description: one-line hook, how to play (mostly idle, click to buy upgrades), "plays in browser, no account", offline earnings note.
- [ ] Tags: Idle, Incremental, Cozy, Farming, Simulation.
- [ ] Release status: Released. Enable comments so feedback comes in.
- [ ] Check the page's Analytics tab for views / browser plays / referrers; note follower count on launch day as the baseline for "30+ follows".

## 2. r/incremental_games Feedback Friday
Rules as of 2026 (checked via the subreddit's rule-change posts):
- [ ] Self-promotion: **1 post per 30 days** for your own content (whole team counts), and posts about your own game must **link to playable content**.
- [ ] The weekly pinned **Feedback Friday** thread is an **exception** and doesn't count toward the 30-day limit. Post the game as a comment there.
- [ ] **Generative-AI disclosure** is required on developer posts about their games; the mods said it's **not required for responses within Feedback Friday**. Include a short "AI Disclosure" line anyway if any AI was used, to be safe.
- [ ] Specify the game name; link the playable itch page; say it's a 2-week test and ask for specific feedback (e.g. "Is the first minute clear? Does the offline payout feel good?").
- [ ] Reply to comments during the day; log feedback as GitHub issues.

Draft comment (for Andy to edit and post himself):
> **Blue Ridge Homestead** (browser, free): a cozy idle game where you grow an empty NC mountain lot into a homestead. Garden beds and chickens fill a roadside stand, customers in old pickups buy your produce, and you come back to offline earnings. There's a leaf-peeper rush in the fall colors. It's a 2-week test, so rough edges are expected. Play: [itch link]. I'd love feedback on whether the first minute is clear and whether coming back the next day feels rewarding.
> AI Disclosure: [fill in truthfully]

## 3. CrazyGames submission
- [ ] Andy creates/uses a **CrazyGames Developer Portal** account and submits the HTML5 zip.
- [ ] **Basic Launch**: SDK optional; if integrated, at minimum trigger `Gameplay start` when playable. Ads are disabled in Basic Launch (fine, monetization is out of scope).
- [ ] Size: initial download ≤ **50 MB** (≤ 20 MB for mobile homepage eligibility), total ≤ 250 MB, ≤ 1,500 files. Our build should be a few MB.
- [ ] Relative paths only.
- [ ] If using the Data module for saves: select the **Progress Save** option in the submission form, otherwise it throws `dataModuleDisabled`.
- [ ] No external/cross-promo links in-game; no custom fullscreen button (CrazyGames provides fullscreen).
- [ ] English text, readable at CrazyGames iframe sizes; PEGI 12 compliant (it is).
- [ ] Covers: **1920×1080** (16:9), **800×1200** (2:3), **800×800** (1:1). Preview videos: landscape 16:9 and portrait 2:3, **15–20 s max**, ≤ 50 MB, no cursor, no promo text, no sound needed.
- [ ] Analytics: external analytics allowed; add the short privacy notice if desired.
- [ ] Basic Launch lasts at least 7 days and 500 plays, or ends after 21 days. Their dashboard shows players, average playtime and D1, a cross-check for our PostHog numbers.
- [ ] Review can take from ~1–2 days up to a couple of weeks; submit early in week 2.

## 4. The 15-second GIF
- [ ] Record 15 s of real gameplay (not mockups): empty lot → first bed + hens → pickup at the stand → leaf-peeper fall colors.
- [ ] Capture at 1280×720, export GIF ≤ 3 MB for itch (reduce colors/fps if needed); keep an MP4 version for CrazyGames preview videos (15–20 s).
- [ ] Show the hook in the first 3 seconds.
- [ ] No cursor, no debug overlay.

## 5. Measurement (about 2 weeks after first public post)
Pull from PostHog (and cross-check platform dashboards):

| Metric | Keep | Kill |
|---|---|---|
| Unique players | 300+ | < 100 |
| Played > 10 min | 15%+ | — |
| D1 return | 10%+ | < 5% |
| Follows / signups (itch followers) | 30+ | — |

Middle zone (100–300 players, or 5–10% D1): decide with Andy; look at qualitative Feedback Friday comments.
