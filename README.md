# HermRetro site

The standalone site for hermretro.com. After the opening, the visitor picks one of three games and the page becomes that game's world. Scrolling down follows the game from the first idea to the final change. With no game picked, the page is a platformer. The site runs entirely in the browser.

## Local development

Use Node.js 22.18 or newer and npm. Previews are local only. When requested, start from the latest `origin/main` in a clean checkout and run the following commands.

```sh
npm ci
npm run dev
```

## Coming Soon

Set `COMING_SOON` in `vite.config.js` and rebuild. With `true`, the homepage shows **Coming Soon**
in place of Install and uses the matching social card. The build omits the installation guide,
system requirements, GitHub links and Discover navigation. Direct catalogue and game URLs still
work in Discover builds. Set it to `false` to restore the install flow, links and original social
card. The live site changes with the next website release.

## Cartridges

The shelf contains the original Apex Sprint GP, Starling Patrol and Clover Cup builds. Pick a cartridge to enter its world and pick it again to put it back. The cartridges beside the handheld do the same. **Play game** and the handheld start the picked game. An empty handheld offers each game in turn. The three Apex looks are also its cover designs and share one ROM.

Use the arrow keys or WASD to steer, Z or Space for A, X for B, Enter for Start and Right Shift for Select. On touchscreens, slide one thumb across the D-pad to steer diagonally while holding A with the other. A standard gamepad also works.

- **Apex Sprint GP** — Start begins or pauses the race. Hold A to accelerate, steer left or right and use B to brake.
- **Starling Patrol** — Start begins a run. Fly with the D-pad and hold A or B to fire.
- **Clover Cup** — Start begins the cup. Use A to advance dialogue, then steer with the D-pad and hold A to gallop.

The player loads the selected ROM and Binjgb on demand. The player files and licenses live in `public/player`. Game projects stay in HermRetro. The site ships the verified `build/game.gbc` files and license notices in `public/roms`, with the original labels in `assets/covers`. The Starling Patrol build is the library project **Starling Patrol 20**, with the bee between two clouds. The checksums in `tests/rom.test.mjs` identify the three builds. After a deliberate ROM update, check the checksum against the library, update the test, and run `node games/screens.mjs` with ImageMagick 7 to capture fresh gameplay previews.

## Scenery

The platformer runs from sunset to sunrise. The three squares in the opening scene choose Sunset, Moonlight or Rose for the whole journey. Draw scenery in sunset colors and `src/scene/palette.js` derives the other two skies.

All scenery and everything moving in it shares one pixel grid, `unit` in `src/layout.ts`. `src/scene/land.js` paints the lake and the shore on either side of the game's world, and `src/scene/scenes.js` paints the land in far, middle and near layers. `src/scene/layers.js` redraws the shore only when its hills shift by a pixel.

The horses, bee and side-view race car in `src/scene/cameos.js` belong to the three shelf games. Reduced motion shows them standing still and holds the hills in place. The lighthouse stays dark until Nous Girl reaches the last ledge in every world.

Clicking the lake or the sea makes ripples and clicking anywhere else sends up a shooting star. With reduced motion neither responds.

The speaker button turns on generated water, crickets and chimes. Sound is off on every visit, pauses while a dialog is open or the tab is hidden, and the button stays on screen while sound is on. No audio files are shipped.

**Play game** grows the Chromatic on the page into the player and closing it returns the handheld to its place.

## Worlds

`src/worlds/story.js` shows the picked game in full colour from the shelf onward and applies the requested change at the last card. `src/plan.js` holds where the steps and the world stand on the desktop and phone pages. A picked game is also a link, such as `/#clover-cup`.

Each folder in `src/worlds` is one world:

- `map.js` holds its route down the page and the names of its sheets. It loads no images, so the route tests run in Node.
- `paint.js` paints one sheet.
- `main.js` holds its words and looks, and draws what moves.

The backdrop of a world is a few large sheets. `src/worlds/worker.js` paints them away from the page, so scrolling and picking stay smooth. In a browser whose workers cannot paint, the page paints them itself. The games load when the shelf comes into view, with the sheets a pick shows first. `src/worlds/backdrop.js` keeps those sheets ready and forgets the rest. `src/worlds/tiles.js` switches directly between finished scenes in a wave of 8×8 tiles when the cartridge, game look or final scene changes. Reduced motion skips the wave. Keep painting out of the click. Do not draw the sheets through a `bitmaprenderer` canvas, which crashes Firefox when the sky fades.

Art taken from the games is in `assets/worlds`, with the place of each piece in `src/worlds/sheets.json` and `src/worlds/drive/park.json`.

## Missing pages

Set `ENABLE_404_GAME` in `vite.config.js` and rebuild. It works independently of `COMING_SOON`.

- `false` shows the animated Sunset Lake scene from `404.html` and `src/postcard/`. The build omits the game and all its assets. Reduced motion holds a still frame.
- `true` restores the verified World 4-04 export. The game and its saves stay intact while the switch is off.

Open `/404.html` or any missing URL to see the selected page. Missing URLs return HTTP 404. Both versions include a home link that works without JavaScript. The live site changes with the next website release.

## World 4-04

With the game enabled, open `/404.html` or a missing path to play. Travel left into the pines or right toward the Observatory. Follow the rope bridge into the woods or visit the cabin behind you. Eight side routes connect the central trail to the canopy, caves, submerged wharf and sky gardens. Waterfall passages link distant areas.

Walk with A and D or the on-screen arrows. Hold Space for higher jumps, use S to descend and W to climb. E activates the current action, including entering the cabin, ringing bells and restoring the Observatory. On touchscreens, nearby actions appear in place of the down arrow. In Lantern Hollow, hold S to dive and Space to swim up. M opens the map, Esc pauses and R returns to the last camp. The on-screen buttons support simultaneous touches.

Collect any three cartridges and interact at the summit to finish. Keep exploring for all 100 coins, five cartridges and 14 campfires, then return to the Observatory for the secret ending. Switching tabs pauses the game.

Reaching any campfire, including a previously lit one, saves discoveries in this browser. What she finds in the lands around the road is saved at once. Every visit starts at Sunset Lake with the coins, cartridges, map, lit fires, bells and Observatory progress from the last save. Leaving before reaching another fire loses what she found on the road since that save. During a visit, R returns to the last checkpoint without saving. Confirming **Start over** clears the save. If browser storage is unavailable, checkpoints still work for the current visit.

When enabled, the site serves a finished [World 4-04](https://github.com/HermRetro/hermatic-world-404) web export. If the game fails to load, it shows a plain missing page with a home link. Keep the game off the homepage and sitemap.

### Updating the game

The Hermatic T3 project contains the engine and game. Edit the game in `hermatic-world-404` and run its local editor at `http://localhost:5174/editor/`. The site has no engine dependency. Vite copies the game unchanged from `public/` when enabled.

The release command uses the signed-in GitHub CLI to resolve the latest stable release of `HermRetro/hermatic-world-404`. It verifies the release tag, commit, GitHub asset digests, archive checksum and every browser file before installing. The first website release under this workflow needs a published game. Until then the existing pin continues to build.

- Preview the website and game versions with `npm run release`. Nothing is written.
- During a website release, `npm run release -- --prepare` updates `public/404.html`, `public/assets/world-404/` and `vendor/world-404.json` together when needed. It tests and pushes that candidate to `main`. Wait for all four browser checks on the new commit.
- To inspect the latest stable game locally without committing, use `npm run import-game`. There is no sibling checkout or cross-repository token in the Pages build.

Website builds work with this repository alone. Engine and game updates never deploy the website. The editor and game sources stay in Hermatic.

## Site artwork and metadata

Run `npm run branding` with Playwright Chromium installed to regenerate the favicon from `assets/hermretro-icon.svg` and the touch icon, both social cards and wide sunset illustration from the homepage pixel art. Commit the PNGs in `public/` with any artwork changes. The build copies the PNGs unchanged. Keep the absolute URLs in `index.html`, `public/robots.txt` and `public/sitemap.xml` on `https://hermretro.com/`.

## Verification

Use Node.js 24 for parity with CI.

```sh
npm ci
npx playwright-core install chromium --only-shell
npm test
```

The default suite builds the site, checks the cartridge and game exports, runs the browser scenarios and starts a temporary loopback preview. The preview uses the same policy as the Cloudflare Pages `_headers` file. The browser scenarios cover the desktop and phone routes, every world and look, keyboard, touch, reduced motion, retries and saved discoveries.

The launch tests run automated axe checks at six viewport sizes through 4K and in every world. They simulate 150 ms latency and 1.6 Mbps downloads on desktop and phone, report the initial encoded bytes, load time and time to the first picked world, and verify that the picked game is controllable. The tests limit the cold page to 200 KiB, the site to 2 MiB and World 4-04 to 12 MiB. The home page fetches nothing of the game. Treat those as regression limits. Run the live checks after each approved release.

For additional browsers, run after the default `npm run build`. Optional `FIREFOX_PATH` and `WEBKIT_PATH` select custom executables.

```sh
npx playwright-core install firefox webkit
BROWSER=firefox npm run test:browser
BROWSER=webkit npm run test:browser
BROWSER=chrome CHROME_PATH=/path/to/google-chrome npm test
```

GitHub Actions runs Chrome, Firefox and WebKit on pushes to `main` and on pull requests. The Chrome job also tests two simultaneous touch inputs through the Chrome DevTools Protocol. Use **Actions → Website checks → Run workflow** on the candidate branch for the native Safari check. It uses a temporary Mac and also runs on pushes to `main`. On a Mac already configured for Safari WebDriver, run `npm run test:safari` after building.

## Hosting

Run `npm run build` and serve `dist/`. The build generates Cloudflare Pages rules for the exact fingerprinted files in this version. Those assets can be cached for a year. Pages reads 100 header rules, so with more files than that the smallest revalidate. HTML, ROMs, player files and stable artwork URLs revalidate. The game fallback stylesheet is allowed by hash and the emulator needs WebAssembly compilation. Keep the site static and the top-level 404 file intact.

## Production

Work directly on `main`, the default branch. Pushes run the browser checks. A stable GitHub release in this repository starts publication independently of the HermRetro plugin. Drafts, prereleases and tags alone leave the live site unchanged.

Cloudflare Pages builds `HermRetro/hermretro-site` from the `production` branch with Node.js 24, `npm run build -- --mode discover` and output directory `dist/`. Enable automatic production deployments only on that branch. Keep preview deployments off and the GitHub App limited to this repository. Never push to `production` by hand.

[hermretro.com](https://hermretro.com/) serves the approved release. The proxied apex points to the Pages project. The proxied `www` record points to the apex. Permanent redirects preserve paths and queries and send HTTP and `www` requests to the HTTPS apex. Host-specific rules respect the site's cache headers and disable the injected analytics script to preserve the HTML and content security policy.

## Release and rollback

1. Start in a clean checkout of the latest `origin/main` with an authenticated GitHub CLI. Run `npm run release` for a read-only preview. Release tags are the version source. The first is `0.0.1`, then the next unused patch above the highest `0.0.x` tag. The notes list changes since `production`. Record the commit, both revisions in `vendor/world-404.json` and the current Pages deployment ID and SHA.
2. Only when asked to release, run `npm run release -- --prepare`, then `npm run release -- --publish`. The publish command also checks for a newer game. If it pushes a new candidate, rerun publication after checks pass. To specify a version, append `--version 1.0.0` after the `--` separator for both preview and publication. The command checks that HEAD matches GitHub's `main` and that Chrome, Firefox, WebKit and native Safari all passed on that commit. It publishes the release through the signed-in CLI so GitHub triggers **Publish website**.
3. **Publish website** checks the tag, the pinned game manifest digest in the release notes, the exact browser results and the latest stable release again before fast-forwarding `production` to the release SHA. Pages builds that commit even if `main` has moved ahead. If the checks were still running at publication, rerun the failed promotion after they pass. If the Pages build failed, retry that deployment in Pages.
4. Confirm the Pages deployment ID, SHA and build result. A successful Cloudflare Pages check triggers **Verify live website**, which builds `production` and runs `npm run check:live` against hermretro.com. It compares the assets and exercises redirects, indexing headers, accessibility, playback and the selected missing page. Run that workflow manually if the check event was missed. Check the production aliases against the `hermretro_production_hosts` redirect list, including a nested path and query.
5. For recovery, obtain explicit rollback approval and use [Pages rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/) for the previous good deployment. Verify its ID and SHA, then fix forward on `main` and publish a new release when requested. Never move a published tag or force-push a branch.

## Discover

The homepage links to Discover between Games and GitHub when Coming Soon is off and the
build includes Discover. Anyone with a catalogue or game URL can open it in either setting.
The sitemap omits Discover, and the page requests `noindex`. The Studio Labs setting
is independent. Standard local builds ship no Discover page or client code, restrict connections
to the site and return the selected missing page for direct game links. A query parameter cannot turn it on.

Use `npm run dev -- --mode discover` for local development or `npm run build -- --mode discover`
followed by `npm run preview` to preview the complete static site with Discover. Preview serves
the last build. Run `npm run build` again to restore the standard output.
`npm test` and `npm run test:browser` check the default build and exercise Discover with both
settings in temporary builds. Cloudflare Pages and **Verify live website** both run
`npm run build -- --mode discover`. Run that build before `npm run check:live`.

To test Discover in native macOS Safari without publishing, select **Actions → Website checks →
Run workflow** on `main` and tick **Test a private Discover build**. The temporary runner reads
the live Apex Sprint GP listing and assets, verifies their digests and allowed origin, and
serves a snapshot on loopback. It tests search, gallery, playback, keyboard, full screen and
the downloaded ROM. The normal release build and browser checks stay independent of the service.

When enabled, the static `/discover/` page reads the public index at `https://discover.hermretro.com/catalogue.json`.
All games shows up to 20 results per page. With three games or fewer it expands the covers and
omits the genre sidebar unless a genre is active. Larger catalogues get genre counts, a phone filter
dialog and numbered pages when needed. Search, genre, order, layout and page travel with the URL.
Saved uses repository IDs in local storage and only shows games still in the public index.
Explore loads its illustrations on demand. Each feature must still match the repository ID, name,
title and cover digest in `src/discover/explore.js`. Other games appear in genre rows.

The gallery checks again on return. While visible it starts at 30–36 seconds and doubles the interval after unchanged or failed reads, up to 240–288 seconds. A refresh retains the
search, sort, genre and current page when possible. A running game stays on its original version.
When advertised, the grid groups up to eight visible cover requests and verifies each digest. A matching
`?since=<revision>` response leaves the grid untouched. Game links use
`/discover/?game=<github-repository-id>` and request just that listing with `?game=<id>`.
For an unfiltered grid the client requests a 20-card page and genre totals. Small catalogues and
older servers still return the compact index. Filtered views, Saved and Explore load that index
on demand in one response when supported, falling back to up to three parts at a time under
one revision. Search terms stay in the browser.
When a listing advertises gallery batching, its cover and screenshots share one request.
An overloaded server can delay the whole artwork queue with `Retry-After`. The current document
keeps up to 1 MiB of recently used encoded artwork. The tab keeps up to 32 small verified images
in session storage and checks their hashes again before reuse. The browser requests files by approved digest
and checks it before display, play or download. The catalogue and game files are independent of a website
release. No creator code is loaded. The same emulator serves the home page and Discover.
Play starts its script and WebAssembly fetch together. A download alone loads neither.

Before promoting a website release, verify the catalogue and report endpoints under the live origin and confirm
one reviewed game opens by its permanent link on mobile and desktop. The isolated test suite intercepts
those endpoints and plays a real ROM without publishing reports or using a GitHub account.
