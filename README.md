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

Open `/404.html` or a missing path to play. Collect three coins in each room and reach the flag. Falling returns you to the current room’s starting bank and keeps collected coins. The best time stays in this browser.

Use A and D to move, hold Space for a higher jump, and press S to drop through floating platforms. Arrow keys and the touch controls work too. Esc pauses and R restarts the run.

Vite builds `404.html` as a second entry point. The dev and preview servers return it with status 404 for missing page requests. The page includes a static landscape and home link if JavaScript is unavailable.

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
