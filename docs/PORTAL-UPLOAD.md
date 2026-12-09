# Upload portal builds

Andy uploads these zips. This repo only builds them.

## Build the zips

Build all three portals with one command.

1. From the repo root, run `npm run package:portals`.
2. Take `portal-zips/itch.zip`, `portal-zips/crazygames.zip`, and `portal-zips/standalone.zip`.
3. Read the printed line for each zip. It gives that zip's byte size and file count.
4. Confirm `index.html` is at the root of each zip.

`npm run build:itch`, `npm run build:crazygames`, and `npm run build:standalone` write one portal to `portal-build/<portal>/` and do not zip it. `npm run build` leaves `VITE_PORTAL` unset and writes the standalone build to `dist/`.

Empty, missing, and unknown `VITE_PORTAL` values build as standalone.

## Upload to itch.io

Upload the itch zip as an HTML project and check it in the embed preview.

1. Create or open the project. Set **Kind of project** to **HTML**.
2. Upload `portal-zips/itch.zip`. File names are case-sensitive, and `index.html` must sit at the zip root.
3. Set the embed to **Embed in page** with a **1280×720** viewport. Turn on the itch **Fullscreen** button.
4. Open the page embed preview, play a session, reload, and confirm the homestead loads with the save still there.

## Upload to CrazyGames

Upload the CrazyGames zip in the preview tool, with progress saves enabled.

1. Open the CrazyGames developer portal and upload `portal-zips/crazygames.zip` in the preview tool.
2. Enable **Progress Save** on the submission form. If **Progress Save** is off, the Data module throws `dataModuleDisabled`. This build then stores `brh.save` and `brh.save.bak` in `localStorage`.
3. Play the preview. Gameplay starts when the homestead is on screen, and it stops when the tab is hidden.
4. Reload the preview and confirm the save is still there.

CrazyGames supplies fullscreen. This game does not add a fullscreen button or a link the player can click.
