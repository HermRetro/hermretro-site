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

After changing the captures, demo inputs or Frog Post ROM, run `npm run tour` with FFmpeg and its libx264 encoder installed. Commit both MP4s and their first-frame posters in `assets/studio` with the source changes. The regular Vite build uses these files directly.

## World 4-04

Open `/404.html` or a missing path to play. Travel left into the pines or right toward the Observatory. Follow the rope bridge into the woods or visit the cabin behind you. Eight side routes connect the central trail to the canopy, caves, submerged wharf and sky gardens. Waterfall passages link distant areas.

Walk with A and D or the on-screen arrows. Hold Space for higher jumps, use S to descend and W to climb. E activates the current action, including entering the cabin, ringing bells and restoring the Observatory. On touchscreens, nearby actions appear in place of the down arrow. In Lantern Hollow, hold S to dive and Space to swim up. M opens the map, Esc pauses and R returns to the last camp. The on-screen buttons support simultaneous touches.

Collect any three cartridges and interact at the summit to finish. Keep exploring for all 100 coins, five cartridges and 14 campfires, then return to the Observatory for the secret ending. Switching tabs pauses the game.

Reaching any campfire, including a previously lit one, saves discoveries in this browser. Every visit starts at Sunset Lake with the coins, cartridges, map, lit fires, bells and Observatory progress from the last save. Leaving before reaching another fire loses discoveries made since that save. During a visit, R returns to the last checkpoint without saving. Confirming New game clears the save. If browser storage is unavailable, checkpoints still work for the current visit.

Vite builds `404.html` as a second entry point. The dev and preview servers return it with status 404 for missing page requests. The page includes a static landscape and home link if JavaScript is unavailable.

### Engine updates

[Hermatic Engine](https://github.com/HermRetro/hermatic-engine) owns the engine, World 4-04, editor, map, saves and gameplay tests. Run `npm run dev` in that repository to work on the game at `http://localhost:5174/404.html` or use `http://localhost:5174/editor/`. The editor is a development tool. Keep the game off the homepage and sitemap.

The website uses a source archive pinned by full Git commit and npm integrity digest. Fresh builds need neither an engine checkout nor private GitHub credentials. The archive excludes the editor and tests. The site supplies its own font, favicon and fallback landscape.

To update the pin after testing an engine commit on `dev`, run the following from a clean site checkout. The engine checkout defaults to `../hermatic-engine`. Pass another path after the commit ID if needed.

```sh
npm run pin-engine -- <full-engine-commit-id>
npm test
```

Review the archive replacement, both package files and the synchronized `404.html` shell. Commit them together on the website’s `dev` branch. Engine and website releases are independent.

## Site artwork and metadata

Run `npm run branding` with Playwright Chromium installed to regenerate the favicon, touch icon, social card and wide 404 landscape from the same pixel art as the homepage. Commit the PNGs in `public/` with any artwork changes. The build copies the PNGs unchanged. Keep the absolute URLs in `index.html`, `public/robots.txt` and `public/sitemap.xml` on `https://hermretro.com/`.

## Verification

```sh
npx playwright-core install chromium --only-shell
npm test
```

The tests play all three games through wins, losses and restarts. Browser tests use the production bundle with external traffic blocked. They cover responsive layouts, continuous scrolling, reduced motion, installation fallback, input, rotation and failed downloads.

For additional browser coverage, install Firefox and WebKit with Playwright. Set `CHROME_PATH` to a Chrome executable for the Chrome run. Optional `FIREFOX_PATH` and `WEBKIT_PATH` select custom executables.

```sh
npx playwright-core install firefox webkit
BROWSER=chrome node --test tests/site.test.mjs
BROWSER=firefox node --test tests/site.test.mjs
BROWSER=webkit node --test tests/site.test.mjs
```

## Releases

Work goes directly to `dev`. The owner approves each promotion from `dev` into `main`. The static build is produced by `npm run build` in `dist/`. Deployment is separate from the local build.
