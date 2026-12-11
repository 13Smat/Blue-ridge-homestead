# Store pages for itch.io and CrazyGames

Use this directory when you fill the itch.io project page and the CrazyGames submission form. The pictures are screenshots of the running game. Zip upload, the embed size, and Progress Save are in [Upload portal builds](../PORTAL-UPLOAD.md). Nothing in this directory is added to those zips.

Sizes were read from the linked pages on 2026-12-09. If a form rejects a file, re-read that page before resizing by hand.

## Fill in the itch.io page

1. Set **Kind of project** to **HTML**. Upload `portal-zips/itch.zip` as [Upload portal builds](../PORTAL-UPLOAD.md) describes.
2. Set **Title** to the title below.
3. Paste the tagline into **Short description**. It is 75 characters. The creator guide does not state a length. A 2019 support thread quotes a save error that expects text between 1 and 120 characters, or empty.
4. Upload `itch-cover-630x500-titled.png` as the cover. `itch-cover-630x500.png` is the same picture with no title, and it stays in this directory.
5. Upload the five `screenshot-desktop-*.png` files as screenshots. The guide recommends 3 to 5, of any pixel size. Leave the `screenshot-portrait-*.png` files out of the gallery. Those phone shots are the stand, the egg hunt, and Stand Rush.
6. Paste the description, then the controls, then the privacy note, into the project description.
7. Set **Genre** to **Simulation**. Add the tags **Idle**, **Incremental**, **Farming**, and **Cozy** if the form offers them. The guide says one genre and up to 10 tags, and it does not list the words. The links below are the live browse pages for those words.
8. Set the price to free. Set visibility to **Public** when you want the page live.

## Fill in the CrazyGames form

1. Upload `portal-zips/crazygames.zip` and turn on **Progress Save**, as [Upload portal builds](../PORTAL-UPLOAD.md) describes.
2. Paste the title into the game name.
3. Paste the description, then the privacy note, into the description. The docs name a description and controls. They do not name a separate tagline field.
4. Paste the controls into the instructions field.
5. Upload the three titled cover files into the matching cover fields. The untitled originals stay in this directory.
6. Choose **Simulation**. Also choose **Clicker** if the form lists it. The developer docs do not publish the form's category list. The two links below are public collections, and the Clicker page says that collection includes idle games.
7. Upload `crazygames-preview-1920x1080.mp4` as the landscape preview and `crazygames-preview-1080x1620.mp4` as the portrait preview. Specs are in [Preview videos](#preview-videos).

Cover files:

| File | Pixels | Field |
| --- | --- | --- |
| `crazygames-cover-1920x1080-titled.png` | 1920×1080 | Landscape, 16:9 |
| `crazygames-cover-800x1200-titled.png` | 800×1200 | Portrait, 2:3 |
| `crazygames-cover-800x800-titled.png` | 800×800 | Square, 1:1 |

The FAQ also asks for thumbnails and does not give them a second size. Use these three covers for the image fields.

The cover page says not to add borders, store logos, or any words other than the game title. It also says a designed cover works better than a plain screenshot, and that the title on the cover helps. Each titled file is the untitled screenshot plus one paper stamp that reads Blue Ridge Homestead. The stamp uses the trail-map paper, ink, and double border. Nothing else is added.

On an 800×800 window and an 800×1200 window the 16:9 map sits on the wooden table with wood above and below. That is the game's layout at those sizes.

## Text to paste

### Title

Blue Ridge Homestead

### Tagline

A quiet mountain homestead that keeps the stand running while you are away.

### Description

155 words.

Blue Ridge Homestead is a small idle game. A hand-drawn Parkway trail map sits on a wooden table, with paper beds, a coop, hens, and old pickups.

You start with one garden bed and two hens. Beans and eggs collect in a pantry. Cars stop at the roadside stand and buy what is stocked. The money pays for more beds, more hens, a faster garden, and a busier road. Corn, a sawmill, and squash come later.

The homestead keeps going when you are not clicking. It saves your progress. If you are away for at least two minutes, the next visit counts one tenth of that time, up to two hours at the start, and a note shows the money you earned.

For a few minutes the map turns fall-colored and more cars arrive. Now and then the hens leave a clutch of eggs to tap.

It plays in the browser. There is no account.

### Controls

1. The beds, hens, and stand run on their own. You do not have to click to earn money.
2. Click **Upgrades** to buy the next improvement when you can afford it.
3. Click a garden bed to switch its crop. That bed starts over.
4. When a clutch is ready, click **A clutch!**, then tap the eggs before the bar runs out.
5. After at least two minutes away, a note names the money you earned. That money is already counted. Click **Collect** to clear the note.
6. Open **Settings** to turn anonymous stats off.

### Privacy note

Paste this. The next section is the check against the code, not more paste.

The game can send anonymous gameplay stats to PostHog when the build includes a project key. It stores a random id in this browser. It does not collect a name or an email, and it does not record the screen. Settings shows this sentence. Anonymous gameplay stats help us improve the game. No personal data. Turn the switch off to stop sending. The game sends nothing when the switch is off, and nothing when the build has no project key. itch.io and CrazyGames keep their own counts of views and plays. This note does not cover those.

### What that note is promising

This matches `src/platform/analytics.ts` and the settings switch.

- The host is `https://us.i.posthog.com` unless the build sets `VITE_POSTHOG_HOST`. Nothing is sent when `VITE_POSTHOG_KEY` is empty.
- The random id lives in `localStorage` under `brh.anon`. PostHog person profiles stay on `identified_only`. Autocapture, pageviews, pageleave, exception capture, and session recording are off.
- Events are `brh_session_start`, `brh_heartbeat` while the tab is visible, `brh_session_end`, `brh_first_purchase`, `brh_upgrade_purchased`, `brh_unlock`, `brh_offline_return`, `brh_leaf_rush_seen`, `brh_minigame_start`, and `brh_minigame_end`.
- **Settings** writes `brh.analyticsOptOut`. The value `1` means off, and a send is dropped.

## Pictures

Covers are the leaf-peeper rush, with the banner "Leaf-peepers on the Parkway!" The titled covers add the paper stamp. Desktop shots are a 1280×720 window. Phone shots are a 390×844 window. The earlier shots loaded a seeded save with `lastSeenAt` set to the load time, so the welcome-back note stayed hidden. The Stand Rush shots and the preview videos use `?capture=1`, which pins the clock at 14:00 so morning fog stays off.

`itch-cover-630x500.png` is 630×500. The capture window was 1260×1000, the same 315:250 ratio, and the picture was scaled down. A window that is already 630 pixels wide puts the HUD on top of the legend.

| File | Pixels | What it shows |
| --- | --- | --- |
| `itch-cover-630x500.png` | 630×500 | Leaf-peeper rush, untitled itch cover |
| `itch-cover-630x500-titled.png` | 630×500 | Itch cover with the title stamp |
| `crazygames-cover-1920x1080.png` | 1920×1080 | Leaf-peeper rush, untitled landscape cover |
| `crazygames-cover-1920x1080-titled.png` | 1920×1080 | Landscape cover with the title stamp |
| `crazygames-cover-800x1200.png` | 800×1200 | Leaf-peeper rush, untitled portrait cover |
| `crazygames-cover-800x1200-titled.png` | 800×1200 | Portrait cover with the title stamp |
| `crazygames-cover-800x800.png` | 800×800 | Leaf-peeper rush, untitled square cover |
| `crazygames-cover-800x800-titled.png` | 800×800 | Square cover with the title stamp |
| `screenshot-desktop-garden-1280x720.png` | 1280×720 | Two bean beds and two hens, pantry still empty |
| `screenshot-desktop-stand-1280x720.png` | 1280×720 | Stock in the pantry and a car at the stand |
| `screenshot-desktop-rush-1280x720.png` | 1280×720 | Leaf-peeper rush |
| `screenshot-desktop-egg-hunt-1280x720.png` | 1280×720 | Egg hunt, including a golden egg |
| `screenshot-desktop-stand-rush-1280x720.png` | 1280×720 | Stand Rush, desktop window |
| `screenshot-portrait-stand-390x844.png` | 390×844 | The stand, phone window, HUD under the map |
| `screenshot-portrait-egg-hunt-390x844.png` | 390×844 | The egg hunt, phone window |
| `screenshot-portrait-stand-rush-390x844.png` | 390×844 | Stand Rush, phone window |
| `crazygames-preview-1920x1080.mp4` | 1920×1080 | Landscape preview, 17 seconds |
| `crazygames-preview-1080x1620.mp4` | 1080×1620 | Portrait preview, 17 seconds |

## Preview videos

`scripts/store-capture.mjs` records both files from the running game with headless Chrome and ffmpeg. The first 1.5 seconds are the titled cover. The rest shows the garden and hens, the stand with stock and income, the upgrade shop, and Stand Rush. The file has no audio track. The capture stylesheet sets the cursor to none, and the recorder sends no mouse moves.

The landscape video opens on `crazygames-cover-1920x1080-titled.png`. The portrait video opens on `crazygames-cover-800x1200-titled.png` scaled to 1080×1620.

Re-measure with `ffprobe -hide_banner -show_streams -show_format` on the mp4. The script rewrites the table between the markers from that measurement.

<!-- preview-specs:start -->
| File | Pixels | Codec | Duration | Streams | Audio | Size | Bit rate | Frame 0 SSIM |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `crazygames-preview-1920x1080.mp4` | 1920×1080 | h264 | 17.000 s | 1 | none | 1194135 bytes (1.19 MB) | 562 kb/s | 0.9846 |
| `crazygames-preview-1080x1620.mp4` | 1080×1620 | h264 | 17.000 s | 1 | none | 649142 bytes (0.65 MB) | 305 kb/s | 0.9873 |
<!-- preview-specs:end -->

## Where the sizes come from

- [Your first itch.io page](https://itch.io/docs/creators/getting-started). Cover images should respect a 315:250 aspect ratio. 315×250 is a minimum, and a larger image at that ratio is better, for example 630×500. Screenshots can be any size. Upload 3 to 5. The title, the short description, and the cover are what listings show. Pick a genre and add up to 10 tags. The project kind includes an HTML embed.
- [itch.io short-description form error](https://itch.io/t/590133/getting-there-was-a-problem-saving-your-project-please-correct-the-errors-and-try-again-short-description-expected-text-between-1-and-120-characters-or-empty-when-ive-posted-a-long-enough-text). A 2019 support reply quotes the save error. Expected text between 1 and 120 characters, or empty. That length is not in the creator guide.
- [Content creator quality guidelines](https://itch.io/docs/creators/quality-guidelines). Provide a cover. Provide screenshots even for an embedded browser game. A GIF is allowed as a cover or a screenshot. This directory uses PNG stills.
- [Uploading HTML5 games](https://itch.io/docs/creators/html5). An HTML project uploads a zip with `index.html` at the root, or a single HTML file. Embed in page takes a viewport you choose. Fullscreen launch does not.
- [Game covers](https://docs.crazygames.com/requirements/game-covers/). Re-read on 2026-12-09. Three covers are mandatory. Landscape 16:9 at 1920×1080. Portrait 2:3 at 800×1200. Square 1:1 at 800×800. Do not add borders, words other than the title, icons, store logos, or copyrighted art you cannot use. Do not use a blurry picture. Preview videos are also mandatory. Length 15 to 20 seconds, and longer videos are cut to 20 seconds. Size 50 MB maximum. Resolutions are full-screen landscape at 1080p in a 16:9 ratio, and full-screen portrait at 1080p in a 2:3 ratio. The page does not give the portrait video a pixel width. This directory uses 1080×1620. Avoid a black screen, a logo transition, black bars, the mouse cursor, "Play Now" or other promo text, and app icons. No sound. Use the static cover as the opening frame.
- [Requirements introduction](https://docs.crazygames.com/requirements/intro/). Submission asks for a game description, controls, and the game covers.
- [FAQ](https://docs.crazygames.com/faq/). Submission metadata is described as description, instructions, and thumbnails, plus a cover design and a trailer. No thumbnail pixel size is stated there.
- [Gameplay requirements](https://docs.crazygames.com/requirements/gameplay/). Text must stay readable at the listed iframe sizes, which include 1280×720, and on mobile where the game supports it. Games must be PEGI 12 compliant. A privacy-policy link is an allowed exception to the no-cross-promo rule. This repo has no separate policy URL. The note above is what you paste.
- [itch.io Simulation genre](https://itch.io/games/genre-simulation), [Idle](https://itch.io/games/tag-idle), [Incremental](https://itch.io/games/tag-incremental), [Farming](https://itch.io/games/tag-farming), and [Cozy](https://itch.io/games/tag-cozy). These browse pages returned a game list on 2026-12-09.
- [CrazyGames Simulation](https://www.crazygames.com/c/sim) and [CrazyGames Clicker](https://www.crazygames.com/c/clicker). Public collections on 2026-12-09. The Clicker page says the collection includes idle games.

## Not in this directory

- An upload or an account change.
