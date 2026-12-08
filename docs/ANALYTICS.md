# Analytics recommendation

Needed: **unique players**, **session length**, **next-day (D1) return**, anonymously, free, and allowed inside itch.io and CrazyGames iframes.

## Options compared

| Option | Unique players | Session length | D1 return | Iframe caveat | Cost / sign-up |
|---|---|---|---|---|---|
| **PostHog Cloud (free)** | Yes (distinct anonymous IDs) | Yes (heartbeats or session duration) | Yes: retention insight on `brh_session_start`, plus our own `days_since_first_seen` property | Must use `persistence: 'localStorage'` so the anonymous ID survives across days. Default `localStorage+cookie` relies partly on cookies, which browsers treat as third-party inside a cross-site iframe. PostHog's **cookieless** mode uses a daily-changing salt, so it **cannot** measure D1. | Free: 1M events/month. **Andy signs up** (no credit card needed). |
| **ByteBrew (web SDK)** | Yes | Yes | Yes: built-in retention dashboards incl. D1 | CrazyGames recommends it. Its web SDK depends on `js-cookie` (cookies), which are unreliable in third-party iframes, so D1 may undercount. Its DPA says the developer obtains consent and offers opt-out. | Free. **Andy signs up.** |
| **GoatCounter** | Unique *visits* per path within an 8-hour session only | No real session length | **No**: no persistent visitor ID, so no retention | — | Free for non-commercial. Can't meet the D1 requirement. |
| **Self-built tiny endpoint** (e.g. Cloudflare Worker + D1/KV) | Yes | Yes | Yes | Works if CORS allows portal origins | Free tier exists, but it's a backend to build, secure and host, plus a **sign-up**. Too much for a 2-week test. |
| **CrazyGames developer dashboard** | "Players" | "Average playtime" | "Retention" (D1) | CrazyGames traffic only | Included; no SDK needed for Basic Launch. Good cross-check, doesn't cover itch/Reddit. |
| **itch.io dashboard** | Views, browser plays | No | No | itch only | Included. Gives plays and referrers; follower count is the "follows" metric. |

## Recommendation: **PostHog Cloud free tier**, anonymous, localStorage persistence

Setup (in `analytics.ts`):
```ts
posthog.init(import.meta.env.VITE_POSTHOG_KEY, {
  api_host: 'https://us.i.posthog.com',
  persistence: 'localStorage',
  person_profiles: 'identified_only',   // default: events stay anonymous, no person profiles
  autocapture: false,
  capture_pageview: false,
  disable_session_recording: true,
  bootstrap: { distinctID: anonId },    // anonId = our crypto.randomUUID() stored in brh.anon
});
```
- Bootstrapping with our own `anonId` means the ID lives in the same storage as the save, so D1 and returning saves line up.
- Events: see DESIGN.md §8. Heartbeat every 30 s while `document.visibilityState === 'visible'`.
- Every event carries `portal`, `build` and `hook`. The `hook` property defaults to `"B"` (the chosen trail-map tabletop, decided 2026-12-08).
- Volume check: a 30-minute visible session ≈ 60 heartbeats + ~30 gameplay events. 1,000 players ≈ 100k events, far below the 1M/month free allowance.
- Respect opt-out: a settings toggle sets `analyticsOptOut` and calls `posthog.opt_out_capturing()`.

### CrazyGames: is it allowed?
- CrazyGames allows external requests (judged only by time-to-gameplay ≤ 20 s) and doesn't ban third-party analytics; it recommends ByteBrew for deeper analytics.
- If the game collects personal data beyond the SDK's events, CrazyGames asks for a Terms/Privacy notice for new players. Our events are anonymous (random ID, no personal data), but the safe, cheap move is a one-line notice in settings: "Anonymous gameplay stats help us improve the game. No personal data." with the opt-out toggle.
- No external links to the analytics provider in-game (CrazyGames limits outgoing links).

### itch.io
- External HTTPS requests are allowed. No analytics restriction found.

### Known limits to report with the results
- Players who clear site data, use private windows, or switch browsers/devices count as new. Expect D1 to be **under**counted slightly.
- The same person on itch and CrazyGames counts twice (separate storage partitions).
- Ad/tracker blockers can drop PostHog requests. If the numbers look suspiciously low versus itch "browser plays" and CrazyGames "players", use those platform counts as the unique-player cross-check.

## Sign-ups Andy must do himself
1. **PostHog**: create a free account and project, copy the project API key into GitHub Actions as a build variable (`VITE_POSTHOG_KEY`; it's a public client key, not a secret, but keep it out of chat).
2. **itch.io**: needed to publish the page (Andy may already have one).
3. **CrazyGames Developer Portal**: needed to submit.
4. **Reddit**: posting in Feedback Friday from Andy's account.
No spending anywhere.
