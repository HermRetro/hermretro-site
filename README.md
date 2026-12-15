# HermRetro site

The standalone sunset journey for hermretro.com. The studio views are captures of HermRetro running a scripted Frog Post planning session. The game shelf, playtest and Chromatic preview use the same playable cartridges. The site runs entirely in the browser.

## Local development

Use Node.js 22.18 or newer and npm.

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

The launch tests run automated axe checks at six viewport sizes through 4K. Phone profiles also cover an interrupted walkthrough and retry with reduced motion and data saving. Passive scrolling with either preference downloads only the poster until the visitor requests the studio or interacts with the video. They simulate 150 ms latency and 1.6 Mbps downloads on desktop and phone, report initial encoded bytes and load time, and verify that playback reaches a controllable game. The tests limit the cold page to 450 KiB, desktop video to 2.6 MiB, phone video to 1.65 MiB and the full site to 6 MiB. Treat those as regression limits. Measure real delivery again on staging.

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

## Private staging

Cloudflare Pages builds `HermRetro/hermretro-site` directly from GitHub. Only `dev` triggers preview builds. The project uses Node.js 24, `npm run build` from the repository root and `dist` as output. Production builds from `main` are disabled. GitHub checks run separately. Keep the GitHub App restricted to this repository.

Open [the dev preview](https://dev.hermretro-site.pages.dev/) and use the owner's email and one-time code. Cloudflare Access protects both `*.hermretro-site.pages.dev` and the bare project address with separate owner-only policies. Preview sessions last 30 days. The unused bare address has a separate 24-hour session. Keep both policies enabled when changing the build. The wildcard covers per-deployment URLs as well as the branch alias.

For a candidate, match its Git SHA in Pages to the local checkout and copy the unique deployment URL from the preview details. The hostname uses the deployment ID, not the Git SHA. Run these commands after `npm ci`:

```sh
npm run build
npm run check:access -- <deployment-url>
npx playwright-core install chromium
npm run test:staging -- <deployment-url>
```

Replace `<deployment-url>` with the complete HTTPS URL. The first check makes anonymous requests to the unique preview, dev alias and bare hostname. It checks redirects to Access, including for missing pages and game and video assets on previews. Check the actual allow list in Access separately. The staging suite repeats the anonymous checks, opens Chromium for sign-in and reuses only the preview cookies in memory. It checks delivery, accessibility, desktop and phone performance, animations, playback, controls and campfire saves. Run it in a desktop session. Use a physical phone over cellular for the final touch and audio check.

For a broken preview, use the previous successful deployment URL while fixing or reverting the change on `dev`. Verify the replacement SHA and the dev alias after the new build. Preview deployments cannot be promoted with the production rollback control.

## Release and rollback

### Rehearse on dev

1. Record `git rev-parse origin/dev` and the two revisions in `vendor/world-404.json`. Confirm Chrome, Firefox and WebKit passed for that SHA. Run the native Safari workflow on that same SHA. Match the Pages preview's commit, run the private staging checks above and keep the deployment URL.
2. Review the install link, touch, sound, rotation, seeking and a campfire reload on physical phones when available. Browser emulation and network throttling do not cover hardware or actual mobile networks.
3. Check the canonical URL, icon and share image locally. Keep the preview private. Third-party crawlers cannot inspect the authenticated preview.
4. Before changing anything, record the current apex and www records, redirects, certificate state, production deployment ID and SHA. Recheck that preview Access covers the wildcard and the bare Pages address. Record whether production has ever been deployed.

### First launch, only with explicit owner approval

1. Keep `dev` as the GitHub default. Create `main` at the approved SHA. Keep automatic production builds disabled during the first deploy. Trigger a Pages production build from `main` and verify its SHA, build log and protected Pages URL before attaching the domain. Leave the two Pages Access policies in place.
2. Attach `hermretro.com` through [Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/) and verify the resulting DNS record, active certificate and HTTPS response. Stop on conflicting records or a pending certificate. Leave unrelated hosts and email records alone.
3. For an unused `www`, use a proxied CNAME to the apex and a [permanent redirect](https://developers.cloudflare.com/rules/url-forwarding/examples/redirect-www-to-root/) matching only `http.host eq "www.hermretro.com"`. Target `concat("https://hermretro.com", http.request.uri.path)` with query preservation on. Redirect HTTP on the apex to the same HTTPS destination. Check both schemes and a nested path. Review TLS settings separately before changing any zone-wide defaults.
4. From a clean build of the approved commit, run `npm run check:live` **only after launch**. This read-only suite targets the public domain, tests permanent redirects, compares served assets with the build, checks indexing headers, and repeats the browser and missing-page checks. Recheck private preview protection. Verify real search and sharing previews after the public URLs resolve.
5. Record the released SHA and Pages deployment ID. For subsequent releases, promote the reviewed candidate through an approved pull request into `main`. Never enable production deployments from `dev`.

### Recovery

Obtain explicit rollback approval. With a previous good release, use [Pages rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/) for the recorded production deployment. Check its SHA, rebuild that revision and rerun `npm run check:live`. With no previous deployment, restore only the recorded changes to the two hosts and redirect rules and verify the prior DNS state. Keep the failing build off the public domain. Revert the faulty change on `dev`, check the replacement on staging and promote again with approval. Never force-push either branch.
