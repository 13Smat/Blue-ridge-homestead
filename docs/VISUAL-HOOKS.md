# Visual hook options

> **Decision (2026-12-08): Andy chose Option B, "Trail-map tabletop".** See [Chosen hook](#decision-2026-12-08-option-b-trail-map-tabletop) below. Options A and C are kept as rejected alternatives.

All three images are **rough AI-generated concept mockups**, only for comparing directions. They are not final art, and they aren't a promise of the art quality a 1-week build can reach.

What the comparables already do:
- **Rusty's Retirement** (Steam, paid, desktop): a pixel farm in a thin strip along the bottom or side of the **desktop**, meant to run while you work. It's a native app overlay.
- **Tiny Terraces**: top-down/angled terrace farm with tiny worker "Fellas" who water, weed and harvest.
- **Tiny Isle**: cozy island farming, magical crops, sprite and animal helpers, decorate.
- **Kinfolks** (itch.io, browser, released Sept 2026): Appalachian **text-based** idle family saga from 1858, a written register of births, deaths, feuds; "runs while you are gone". Same region, but no spatial homestead scene, no production-chain visuals.

Takeaway: nobody in this set shows a **Blue Ridge homestead beside a road with customers driving up**. Kinfolks owns "Appalachian story"; the visual homestead lane is open.

---

## Option A: "Window on the Ridge" strip (Rusty-style): rejected

![Concept mockup A](mockups/hook-a-window-ridge-strip-sm.jpg)

The game frame split in two: a calm, layered Blue Ridge vista on top (~60%) and a thin side-view strip of the homestead along a gravel road at the bottom (~40%). It was the plan's recommendation because it answered the Rusty's Retirement reference and had the lowest art and tech cost. A web page also can't overlay the desktop from a portal iframe, so the strip would only ever be a composition inside the game frame. **Not chosen.**

## Option B: "Trail-map tabletop": **chosen (2026-12-08)**

![Concept mockup B](mockups/hook-b-trail-map-diorama-sm.jpg)

**What it is.** The whole game is a hand-drawn Blue Ridge Parkway trail map lying on a wooden table, with contour lines, a winding road, trail markers, a compass and a coffee mug at the edges. The homestead pieces are little pop-up paper-craft buildings standing on the map. Paper cars drive along the drawn road to the stand. UI looks like stamped map labels.
**Why it stands out.** Nobody in the comparable set uses a map/paper-craft presentation. It's strongly "Blue Ridge" without leaning on scenery alone, and it photographs well as a thumbnail. Risk: a top-down map reads closer to Tiny Terraces' overhead farm, and the paper props can look busy at small iframe sizes.
**Art cost.** Medium to high. It needs a convincing paper texture, contour-line art, and consistent paper-craft sprites with fold lines and shadows. CC0 paper textures exist, but matching the pop-up style across 6–8 objects is fiddly. Estimate 2–3 days, which eats into the 1-week build.
**Tech implications.** DOM/SVG works (SVG contour paths, CSS drop shadows for pop-ups). Cars following a winding road need a motion path (`offset-path` in CSS, well supported in current browsers) or a small canvas layer. Text legibility on textured paper needs care for CrazyGames' readability checks.

## Option C: "Weather diorama" tabletop miniature: rejected

![Concept mockup C](mockups/hook-c-weather-diorama-sm.jpg)

A miniature model-train-style diorama on a round wooden base with a weather dial, where fog, rain and light shifts are the star. It had the highest art cost (3+ days for the 3D-rendered look) and pushed toward a canvas engine such as PixiJS. **Not chosen.**

## Decision (2026-12-08): Option B, "Trail-map tabletop"

Andy picked **B**. The game scene is a hand-drawn Blue Ridge Parkway trail map on a wooden table: contour lines, a winding road, stamped map labels, and the homestead pieces as pop-up paper-craft buildings on the map (garden beds, chicken coop and hens, sawmill once built, roadside stand). Paper cars drive along the drawn road to the stand. The scene-layout ticket (ticket 6) is written for B.

What this means for the build:
- Keep B's art cost (estimated 2–3 days) in check: ticket 6 uses **placeholder SVG/CSS art only**, no art pass. A flat paper-textured background, simple SVG contour lines, and flat paper-cutout shapes for buildings and cars are enough for the test.
- Watch the two risks from above: keep the map uncluttered so it doesn't read like a busy overhead farm, and keep stamped labels and counters legible at 821×462.
- Cars follow the drawn road with a CSS `offset-path` motion path (or simple keyframed waypoints if `offset-path` misbehaves).
- Fall-color rush and morning fog (DESIGN.md §6) apply to the map: a warm fall-color tint over the map's forest and ridge drawings, and a soft fog layer drifting across the map.

### Rejected alternatives
- **A, "Window on the Ridge" strip**: was the plan's recommendation (lowest art and tech cost, closest to the Rusty's Retirement reference). Not chosen.
- **C, "Weather diorama" tabletop miniature**: highest art cost and pushes toward a canvas engine. Not chosen.
