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

The desktop and phone edits use separate keyframes from the sandbox’s Frog Post session in `assets/tour`. The edit adds typing, focus changes, clicks and touch indicators. The final five seconds show the website’s Dusk ROM running in Binjgb. Both the recording and **Take over** use the inputs in `src/games/demo.js` so the player can resume partway through a delivery.

After changing the captures, demo inputs or Frog Post ROM, run `npm run tour` with FFmpeg and its libx264 encoder installed. Commit both MP4s in `assets/studio` with the source changes. The regular Vite build uses these files directly.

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
