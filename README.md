# HermRetro site

The standalone sunset journey for hermretro.com. The studio views are captures of HermRetro running a scripted Frog Post planning session. The game shelf, playtest and Chromatic preview use the same playable cartridges. The site runs entirely in the browser.

## Local development

Use Node.js 22.18 or newer and npm. Previews are local only. When requested, start from the latest `origin/dev` in a clean checkout and run the following commands.

```sh
npm ci
npm run dev
```

## Cartridges

Frog Post, Dead Letter Lighthouse and Signal Lost are original Game Boy Color games. The player loads the selected ROM and Binjgb on demand. The player files come from HermRetro’s `player/web/js` directory. Binjgb and GB Studio license notices are in `public/player`.

Use left and right arrows or A and D to move. Z, Space or Enter starts a game or performs its action. X restarts. Right Shift cycles the pond palette. Touch controls and standard gamepads use the same inputs.

The site ships its downloadable cartridges in `public/roms`. Rebuild these assets after editing the C sources, font or tiles in `games`. Use Python 3, ImageMagick 7 and HermRetro with its provisioned GBDK toolchain. Set `HERMRETRO_ROOT` if the plugin checkout is elsewhere than `../hermretro`. Set `GB_STUDIO_TOOLCHAIN_ROOT` to the directory containing `.local/gbdk`.

```sh
python games/build.py
node games/screens.mjs
```

The builder creates temporary projects through HermRetro’s MCP engine and runs `rom_build`. The screenshot tool boots those games in the site’s emulator.

## Studio walkthrough

The desktop and phone clips in `assets/tour` are separate recordings of the HermRetro sandbox with Custom games enabled. A scripted model asks the planning questions and runs the build tools against the site's Frog Post sources. The phone recording hides secondary toolbar actions to keep the current step readable. Each 25-second edit keeps the real studio interactions, with waits shortened and a pointer or touch indicator added for visibility.

Record at 1432×828 or 512×828. Align the source clips’ Idea, Plan, Style, Build and Play chapters to 0, 5.5, 13, 19.5 and 25 seconds. Check that the build counts through all four tasks, then click Play at the end. The reading pauses in `tools/tour.mjs` extend the studio footage to 40 seconds. The finished 45-second walkthrough starts each chapter at 0, 7, 23, 31 and 40 seconds. The final five seconds show the Dusk ROM running at normal speed in Binjgb. The video and **Take over** share the display bounds, inputs and timing in `src/games/demo.js`.

After changing the captures, demo inputs or Frog Post ROM, run `npm run tour` with FFmpeg and its libx264 encoder installed. Commit both MP4s and their first-frame posters in `assets/studio` with the source changes. The regular Vite build uses these files directly. Pages returns the complete MP4 for byte range requests. The walkthrough fetches only the visible layout's cut and plays it from an in-memory data URL so every chapter is seekable. The poster stays visible during download. The CSP allows data URLs only for media and images.

## World 4-04

Open `/404.html` or a missing path to play. Travel left into the pines or right toward the Observatory. Follow the rope bridge into the woods or visit the cabin behind you. Eight side routes connect the central trail to the canopy, caves, submerged wharf and sky gardens. Waterfall passages link distant areas.

Walk with A and D or the on-screen arrows. Hold Space for higher jumps, use S to descend and W to climb. E activates the current action, including entering the cabin, ringing bells and restoring the Observatory. On touchscreens, nearby actions appear in place of the down arrow. In Lantern Hollow, hold S to dive and Space to swim up. M opens the map, Esc pauses and R returns to the last camp. The on-screen buttons support simultaneous touches.

Collect any three cartridges and interact at the summit to finish. Keep exploring for all 100 coins, five cartridges and 14 campfires, then return to the Observatory for the secret ending. Switching tabs pauses the game.

Reaching any campfire, including a previously lit one, saves discoveries in this browser. Every visit starts at Sunset Lake with the coins, cartridges, map, lit fires, bells and Observatory progress from the last save. Leaving before reaching another fire loses discoveries made since that save. During a visit, R returns to the last checkpoint without saving. Confirming New game clears the save. If browser storage is unavailable, checkpoints still work for the current visit.

The site serves a finished [World 4-04](https://github.com/HermRetro/hermatic-world-404) web export. A missing URL returns the game with HTTP 404. Its fallback landscape and home link work without JavaScript. Keep the game off the homepage and sitemap.

### Updating the game

The Hermatic T3 project contains the engine and game. Edit the game in `hermatic-world-404` and run its local editor at `http://localhost:5174/editor/`. The site has no engine dependency. Vite copies the game unchanged from `public/` into the deployed site.

1. In the game checkout, test a clean game commit with `npm test`. This also creates the web export. For a build alone use `npm run export:web`.
2. In this repository run `npm run import-game -- ../hermatic-world-404/dist`. The argument may point to any downloaded export directory. The importer verifies the game and engine revision IDs, asset paths and SHA-256 checksums before replacing files.
3. Run `npm test`. Review and commit `public/404.html`, `public/assets/world-404/` and `vendor/world-404.json` together on `dev`. To roll back, import an older verified export or revert its website update.

Website builds work with this repository alone. Engine and game updates never deploy the website. The editor and game sources stay in Hermatic.

## Site artwork and metadata

Run `npm run branding` with Playwright Chromium installed to regenerate the favicon, touch icon, social card and wide sunset illustration from the same pixel art as the homepage. Commit the PNGs in `public/` with any artwork changes. The build copies the PNGs unchanged. Keep the absolute URLs in `index.html`, `public/robots.txt` and `public/sitemap.xml` on `https://hermretro.com/`.

## Verification

Use Node.js 24 for parity with CI.

```sh
npm ci
npx playwright-core install chromium --only-shell
npm test
```

The default suite builds the site, checks the cartridge and game exports, runs the browser scenarios and starts a temporary loopback preview. The preview uses the same policy as the Cloudflare Pages `_headers` file. The browser scenarios cover the desktop and phone routes, keyboard, touch, reduced motion, retries, saved discoveries and the video handoff.

The launch tests run automated axe checks at six viewport sizes through 4K. Phone profiles also cover an interrupted walkthrough and retry with reduced motion and data saving. Passive scrolling with either preference downloads only the poster until the visitor requests the studio or interacts with the video. They simulate 150 ms latency and 1.6 Mbps downloads on desktop and phone, report initial encoded bytes and load time, and verify that playback reaches a controllable game. The tests limit the cold page to 450 KiB, desktop video to 2.6 MiB, phone video to 1.65 MiB and the full site to 6 MiB. Treat those as regression limits. Run the live checks after each approved release.

For additional browsers, run after building. Optional `FIREFOX_PATH` and `WEBKIT_PATH` select custom executables.

```sh
npx playwright-core install firefox webkit
BROWSER=firefox npm run test:browser
BROWSER=webkit npm run test:browser
BROWSER=chrome CHROME_PATH=/path/to/google-chrome npm test
```

GitHub Actions runs Chrome, Firefox and WebKit on pushes and pull requests. The Chrome job also tests two simultaneous touch inputs through the Chrome DevTools Protocol. Use **Actions → Website checks → Run workflow** on the candidate branch for the native Safari check. It uses a temporary Mac and also runs on pushes to `main`. On a Mac already configured for Safari WebDriver, run `npm run test:safari` after building.

## Hosting

Run `npm run build` and serve `dist/`. The build generates Cloudflare Pages rules for the exact fingerprinted files in this version. Those assets can be cached for a year. HTML, ROMs, player files and stable artwork URLs revalidate. The game fallback stylesheet is allowed by hash and the emulator needs WebAssembly compilation. Keep the site static and the top-level 404 file intact.

## Production

Cloudflare Pages builds `HermRetro/hermretro-site` from GitHub with Node.js 24, `npm run build` and output directory `dist`. Keep the GitHub App limited to this repository. GitHub checks run on pushes and pull requests. Pages preview builds and automatic production deployments are disabled. Keep `dev` as the GitHub default branch.

[hermretro.com](https://hermretro.com/) serves the approved release. The proxied apex points to the Pages project. The proxied `www` record points to the apex. Permanent redirects preserve paths and queries and send HTTP and `www` requests to the HTTPS apex. Host-specific rules respect the site's cache headers and disable the injected analytics script to preserve the HTML and content security policy.

## Release and rollback

1. Record the candidate SHA and the two revisions in `vendor/world-404.json`. Confirm Chrome, Firefox and WebKit passed. Run the native Safari workflow on the same SHA. Use `npm test` for local checks and `npm run build` followed by `npm run preview` for an optional local production preview.
2. Record the current production deployment ID and SHA. With explicit release approval, promote the reviewed candidate through a pull request into `main`. Trigger the Pages production build from `main` and verify the deployed SHA and build log. Keep preview builds disabled.
3. Record the released SHA and Pages deployment ID. Check the Pages production aliases against the `hermretro_production_hosts` redirect list, including a nested path and query. The list covers the project hostname and its subdomains. From a clean checkout of that revision, run `npm ci`, `npm run build` and `npm run check:live` with Chromium installed. The read-only live checks compare public assets with the build and verify redirects, indexing headers, accessibility, playback and the hidden game.
4. For recovery, obtain explicit rollback approval and use [Pages rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/) for the previous good deployment. Verify its SHA and rerun the live checks against that revision. Correct the problem on `dev` and promote again with approval. Never force-push either branch.
