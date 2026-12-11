# 3D plan: movable-camera homestead

Status: proposal for Andy to decide on. Nothing here is scheduled. Written 2026-12-11 against `main` at `babe66c` (chores, #41). The 2D art pass (#42) is in progress and is not affected by this plan.

## 1. Recommendation

**3D is possible, but don't build it during the 2-week test.** Ship the test with the 2D trail-map look and the #42 art pass. Decide on 3D only after the test results are in:

- **Test passes a keep threshold** (300+ players, or 15% playing over 10 minutes, or 10% D1, or 30+ follows): 3D becomes a candidate for the next version. Start with the 2 to 3 day greybox spike (ticket 1 below) and show it to players before committing to art.
- **Test lands in the middle:** don't spend on 3D yet; read player feedback first.
- **Test is killed** (under 100 players or under 5% D1): stop. A new look won't fix a loop people don't enjoy.

Why wait:
- The test measures whether the idle loop is fun. Changing the look halfway through mixes two variables, and the 2D art pass already changes the look once.
- 3D is roughly 13 to 20 working days (see section 7). That's time taken from Number Ranch, which the project scope says not to do.
- The chosen visual hook is B, "Trail-map tabletop" (`docs/VISUAL-HOOKS.md`). A realistic 3D farm would drop that hook. If 3D happens, it should be a **paper-craft diorama**: the same paper map, with folded-paper buildings and cut-out trees standing up on it, seen from a tilted camera. That keeps the hook and keeps the art cheap.

What 3D buys: a movable camera, depth, lighting and nicer chore animations. None of it changes the core loop, so treat 3D as polish for a proven game.

## 2. Stack options

Versions are the latest on npm on 2026-12-11. Bundle sizes were measured on the box: Vite 8 production build of a minimal scene for each option, gzip level 9. They include React only where noted.

| Option | Version | Measured JS (gzip) | Fit with this React app | Notes |
|---|---|---|---|---|
| **three.js + @react-three/fiber (+ drei)** | three 0.187.0, fiber 9.8.2, drei 10.7.9 | fiber + three + React: 309 KB. With drei `OrbitControls`, `useGLTF`, `Html`: 337 KB. React alone: 67 KB | Best. Scene objects are React components driven by the same props as `TrailMapScene` | fiber's peer range is `react >=19 <19.4`; the repo has React 19.3.1, so it fits today but pin versions |
| three.js directly, no fiber | three 0.187.0 | three core, full namespace import: 131 KB. Named imports of the usual scene classes + `OrbitControls` + `GLTFLoader`: 158 KB | Fine, but you write the React-to-scene sync yourself | Smallest 3D option. Worth it only if bundle size becomes a problem |
| Babylon.js | @babylonjs/core 9.39.0 | 425 KB (33 files, minimal scene with arc-rotate camera) | Imperative engine inside a React wrapper | Full editor and tooling, but heavier and a second mental model |
| PlayCanvas engine | playcanvas 2.24.4 | Whole engine: 756 KB. Tree-shaken minimal app (`AppBase` + render/camera/light + glTF): 327 KB | Imperative engine; `@playcanvas/react` exists | Tree-shakes well only with `AppBase` and explicit system lists ([PlayCanvas bundle-size docs](https://developer.playcanvas.com/user-manual/engine/bundle-size/)). Its editor is a hosted service, which cuts against Andy's preference for tools he controls |
| 2.5D fake (tilted CSS/SVG layers, parallax) | none | about 0 KB extra | Same DOM/SVG scene as today | Cheap depth and parallax, but no real orbit camera and chores stay flat |

**Recommended: three.js + @react-three/fiber, with drei only for small pieces (`OrbitControls` or `camera-controls`).** It's the smallest step from the current React code, and the 3D code loads lazily, so its ~250 to 270 KB gzip never reaches players on the 2D view. If the lazy chunk turns out too big on phones, drop drei and then fiber and use plain three.js.

For comparison, today's main JS is 88 KB gzip, and the itch zip is about 234 KB (zipped on the box with Python, since `zip` isn't installed there).

## 3. Camera

- **Type:** orbit camera around the center of the homestead (`OrbitControls` from drei/three, or `camera-controls`). Perspective camera, field of view about 35°, so the look stays close to the flat tabletop view.
- **Limits:**
  - Tilt: 30° to 65° from horizontal. Players can't go under the table or straight overhead.
  - Turn: ±40° left and right of the default angle.
  - Zoom: from the full map down to about 60% of that distance. Never close enough to lose the stand or the road.
  - Pan: off. Damping on, so moves ease to a stop.
- **Mouse:** left-drag orbits, wheel zooms.
- **Touch:** one finger on empty ground orbits. Two fingers pinch to zoom and twist to turn. One finger on a chore or mini-game target is a tap or swipe, not a camera move.
- **Keyboard:** arrow keys turn and tilt, `+`/`-` zoom, `0` or `Home` resets.
- **Reset button:** a small "reset view" button in the HUD corner, shown only after the camera has moved. **Reduce motion:** respect `prefers-reduced-motion` by turning off damping.

**Coexisting with taps (chores and mini games):**
- Chores currently use pointer capture and swipe on DOM elements, with hit areas of at least 48×48 px (`HIT` in `src/ui/Chores.tsx`). Egg Hunt and Stand Rush are DOM overlays on top of the scene.
- In 3D, keep Egg Hunt and Stand Rush as the same DOM overlays, and lock the camera while a mini game runs.
- Harvest and feed chores move into the 3D world: each plant, egg and the feed scoop gets an invisible, larger hit box. Picking uses three's raycaster (fiber does this for you with `onPointerDown` / `onClick` on meshes).
- Tell a tap from a camera drag by movement: if the pointer moves less than about 8 px between down and up, treat it as a tap. Otherwise it's an orbit.
- Keep hit boxes at least 48 px on screen at the furthest zoom. For swipe-to-pick, raycast on pointer move and pick each new plant crossed, as the 2D swipe does.

## 4. Art pipeline

- **Style:** paper-craft diorama. Flat-shaded, low-poly models with a paper texture, folded edges and soft shadows, sitting on the existing map.
- **Starting assets:**
  - [Kenney](https://kenney.nl/support): all asset-page assets are CC0, and credit isn't required.
  - [Quaternius](https://quaternius.com/license.html): now under the Quaternius Asset License (QAL v1.0, updated 2026-08-28). It's free for commercial games with no credit needed, but you can't resell or redistribute the assets themselves, which is fine inside a game. Check each pack page.
  - Use kits for blockout and props only. Recolor and reshape them so the result looks like the trail-map hook, not a stock kit.
- **Tool:** Blender (free). Export GLBs grouped as map base, buildings, crops per growth stage, hens, cars, trees.
- **Materials:** one shared color atlas (palette texture) for most props, so many objects share one material and can be drawn together. Use `MeshStandardMaterial` or `MeshLambertMaterial`; skip normal maps.
- **Compression** with [glTF Transform CLI](https://gltf-transform.dev/cli) (`@gltf-transform/cli` 4.5.1):
  - Geometry: **meshopt** (`gltf-transform meshopt`). Its decoder is about 7.7 KB gzip. Draco is an option too, but its decoder is about 63 KB gzip (wasm) plus an 11.5 KB wrapper, so meshopt is the better default here.
  - Textures: WebP first, since a palette atlas is small anyway. Use **KTX2** only if texture memory on phones becomes a problem; the Basis transcoder is about 245 KB gzip (wasm), which is a lot to add for small atlases.
  - Keep decoder files in the repo and load them with relative paths, as CrazyGames requires.
- **Repeats:** hens, crops, trees and cars use `InstancedMesh`, one draw call per kind. Record asset sources and licenses in `docs/3D-CREDITS.md`.

## 5. Budgets

CrazyGames' published limits ([technical requirements](https://docs.crazygames.com/requirements/technical/)):
- Initial download ≤ 50 MB. For the mobile homepage it must be ≤ 20 MB.
- Total size ≤ 250 MB and ≤ 1,500 files.
- With the SDK, the initial download is measured up to the first Gameplay start event. This game calls `gameplayStart()` when it becomes playable.
- 4 GB Chromebooks must run smoothly, and games that work badly on Safari are disabled there.

Proposed budgets for this game. These are our own targets, set well under the portal limits:

| Budget | Target | Why |
|---|---|---|
| 2D initial download (default view) | stays about today's ~234 KB zip | 3D must not slow the default view |
| 3D lazy chunk (engine + scene code) | ≤ 350 KB gzip | fiber + drei measured at 337 KB gzip including React |
| 3D assets (GLBs + atlas) | ≤ 2.5 MB transferred | keeps 3D total around 3 MB |
| Decoders | meshopt ~8 KB gzip; no KTX2 unless needed | see section 4 |
| Whole build | ≤ 10 MB | far under 20 MB mobile and 50 MB limits |
| Draw calls | ≤ 80 per frame | instancing and shared atlas |
| Triangles | ≤ 100k visible | low-poly diorama |
| Frame rate | 60 fps on desktop and Chromebook; ≥ 30 fps on a mid-range Android phone | idle game, but camera moves must feel smooth |
| Pixel ratio | cap at 2 (1.5 on phones) | fill rate is the usual phone bottleneck |

**Loading and fallback:** the 2D scene loads first and is playable right away. Load `src/scene3d` with a dynamic `import()` only when 3D is requested. If WebGL is missing, the chunk or a model fails, or the context is lost, stay on 2D and log it.

- If the frame rate stays under 30 fps for several seconds, lower the pixel ratio, then turn off shadows. If it's still slow, offer to switch back to 2D.

## 6. Architecture

- **`src/sim` stays untouched.** It has no rendering code, and saves stay at `SAVE_VERSION` 4. The camera choice is a display setting, not game state.
- **Shared scene model:** `src/scene/model.ts` already turns game state into `TrailMapSceneModel` (beds, hens, sawmill, cars, cash). Share or widen it so both views read the same thing; `TrailMapScene` keeps working unchanged.
- **New `src/scene3d/`:**
  - `Homestead3D.tsx`: the fiber `<Canvas>` and scene, taking the same props as `TrailMapScene` (`model`, `rush`, `ripe`, `hungry`, `overlay`, and so on).
  - `layout3d.ts`: world positions that match the 2D slot layout in `geometry.ts`, so the two views show the same homestead.
  - `camera.ts`, `picking.ts`, `capability.ts`: limits and reset, raycast hit boxes and tap-vs-drag, WebGL check and fallback.
- **Choosing the view:** `?view=3d` for testing, plus a "3D view" toggle in settings once it's stable. Remember the choice in `localStorage` (a separate key, not the save). Default stays 2D until 3D has passed device tests.
- **Chore and mini-game callbacks stay the same** (`onPick`, `onFeed`, `onGather`, `onTap`, `onServe`), so `App.tsx` doesn't care which view is showing.
- **Analytics:** add a `view` property (`2d` | `3d`) to every event, next to the existing `portal`, `build` and `hook`. Add `brh_view_changed` and `brh_3d_fallback` (with a reason). Then compare session length and D1 by `view`. Only A/B test 3D once there are enough players to read it.

## 7. Build order

Each ticket is one GitHub issue, one branch and one PR. Efforts are rough, for one agent or developer, and assume the go decision in section 8.

| # | Ticket | Done when | Effort |
|---|---|---|---|
| 1 | Greybox spike behind `?view=3d` | Lazy fiber canvas shows boxes for beds, coop, stand and road from the scene model; 2D unchanged; bundle report in the PR | 2–3 days |
| 2 | Shared scene model | Model extracted or widened; both views use it; existing scene tests pass | 0.5 day |
| 3 | Constrained camera | Limits, mouse, touch, keyboard, reset button, reduced motion; unit tests for clamping | 1–2 days |
| 4 | Art pipeline and blockout assets | Blender export + glTF Transform script, meshopt, atlas; paper-craft blockout GLBs; credits file | 2–3 days |
| 5 | Diorama art pass | Final paper-craft models, hens, crops by stage, cars on the road, fog and fall colors | 3–5 days |
| 6 | Chore and mini-game input in 3D | Raycast hit boxes, tap-vs-drag, swipe picking, feed and gather, mini-game overlays, camera lock | 2–3 days |
| 7 | Fallback, performance and budgets | WebGL check, context-loss fallback, pixel-ratio cap, fps downgrade, CI size check for the 3D chunk | 1–2 days |
| 8 | Analytics `view` property and settings toggle | Events carry `view`; toggle in settings; ANALYTICS.md updated | 0.5–1 day |
| 9 | Device pass and store media | Real-device results recorded; new screenshots if 3D ships | 1 day |

Total: about 13 to 20 working days. Ticket 1 alone is enough to decide whether the look works.

**Real-device tests:**
- A 4 GB Chromebook, because CrazyGames disables games that don't run smoothly there.
- A mid-range Android phone in Chrome, and an iPhone in Safari, in both orientations.
- The CrazyGames preview tool and the itch embed at 1280×720, and a small iframe.
- Checks: chore taps and swipes when zoomed out, camera moves never steal a tap, saves load, fallback with WebGL disabled, time to playable.

## 8. Risks and go/no-go

| Risk | Mitigation |
|---|---|
| 3D loses the trail-map look players came for | Paper-craft diorama style; decide from the ticket 1 spike screenshots |
| Time taken from Number Ranch | Only after the test passes; one ticket at a time |
| Bundle growth and slow first load | Lazy-load 3D; 2D stays default; CI size check |
| Camera gestures break chore taps | Tap-vs-drag threshold, larger hit boxes, camera lock during mini games |
| fiber peer range pins React below 19.4 | Pin versions; plain three.js is the fallback stack |
| Slow phones, Chromebooks, Safari; maintaining two views | Budgets, instancing, pixel-ratio cap and 2D fallback; shared scene model and same callbacks |

**Go** if all of these hold:
1. The 2-week test meets at least one keep threshold.
2. The ticket 1 spike runs at the fps and size budgets above on a mid-range phone and a Chromebook.
3. Andy likes the paper-craft spike next to the 2D art pass.

**No-go** if the test is killed, the spike misses the budgets, or the 3D look tests worse than 2D with players. In that case a 2.5D parallax pass on the existing scene is the cheaper way to add depth.
