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

### Living world

The clock starts at 17:30 when play begins. A day takes 30 minutes of active play. A map, pause or hidden tab stops the simulation. The moon and sun button jumps to 23:30 or sunset, then time continues. Weather fronts move east, turning to snow at altitude. The current time, forecast and animal positions are local to this visit.

Seven optional entrances respond to the time, weather or a celestial event. Entering one keeps it open even after conditions change. Climb to its upper floor to awaken a shrine. The map marks discovered entrances with a star, which brightens when the shrine is awake. These discoveries follow the existing campfire rules and leave the original completion requirements unchanged.

The fixed-step loop updates nearby wildlife at 30 Hz and distant habitats at 1 Hz. `src/world/nature/` owns the clock, forecast sampling, habitats, sky, weather and optional rooms. Use `forecastAt` for location-specific conditions so a door, its artwork and the weather use the same front. Run `node --test tests/nature.test.mjs` to exercise the cycles and play through each optional route.

### Rendering World 4-04

The landscape and interiors use Canvas pixel art. The character keeps a separate 104 × 104 sprite layer. `src/world/lighting/` draws lights, mist, reflections and particles on the game’s pixel grid. WebGL2 draws one batch per visible space. Canvas handles the editor map, devices without WebGL2 and graphics context loss. Inspect the `data-renderer` attribute of `#game` in the browser to see which renderer is active.

Call `emit` while painting a visible, active fixture. The light follows the current camera translation. Add a reflective surface in `water.js` using its left edge, right edge, waterline, depth and opacity in local pixels. Keep animated particles in world coordinates and use the scene clock so they pause with gameplay. The batch holds 12,288 primitives and culls offscreen work. Run `npm test` to check both renderers, locked rooms, water masks, reduced motion and the editor playtest.

### Visual world editor

Open Living world in the inspector to preview a time, weather or event on the map and in Play. Preview choices stay out of the saved document. Regional cycle sets a preferred front for every second weather interval and an extra daily event for the selected zone. Auto restores the natural schedule. Use Place to add wildlife habitats on the main trail. Nocturnal animals, frogs and butterflies appear under their preferred conditions.

Run `npm run dev` and open `/editor/` on the Vite development server. Only the checked-in map is part of the game build. The editor, playtest frame and save endpoint are development tools.

- Pick a location, a trail or a spot on the overview. Drag empty space to pan, use the wheel or zoom buttons to scale, and toggle the grid, geometry or moonlight. On narrow screens, the two panel buttons open Locations and Inspector.
- Drag a round terrain point to reshape a slope. Square points follow the hand-painted shore, bridge joins or fixed puzzle floors. Select an object, vine or machine to adjust its position. Terrain mode also outlines the cavern collision boxes.
- Choose Trail, set Above or Below and select two unused main path points. The inspector edits the new trail’s name, rise and artwork. Passage links a main point to an interior point of a side trail. Select either endpoint to jump to the other end. Deleting an added trail removes its dependent objects and passages in the same undo step.
- Place scenery on a nearby path. Wildlife and campfires use the main trail. Coins and campfires snap to discovery points. Play from here starts on the selected path. Start sets a temporary marker for Play. Each playtest runs the game with a private in-memory save.
- Use Ctrl/Cmd Z to undo, Ctrl/Cmd Shift Z to redo, Delete to remove a selected prop, G for grid, H for geometry and P to play. A browser draft survives reloads on the same origin. Import validates a JSON copy before replacing the draft.

On localhost, Save validates and replaces only `src/world/design.json`. If the file has changed elsewhere, export the draft before reloading. On a network address, Save copy downloads the map. Import that file into the localhost editor and save, or run `npm run apply-world -- /path/to/design.json` from this repository. Review the diff, play the edited routes and run `npm test` before committing. The editor never pushes changes.

### Expanding the hidden game

Keep World 4-04 on the missing-page response. The homepage and sitemap omit it. The build needs no separate game route.

- Edit a region in `src/world/regions/`. Register new regions west to east in `index.js`. Each profile row spans 440 world pixels with four elevation samples. Column `i` is centered at `110 * i + 55`. Regions must join without gaps. The original lake has a hand-drawn floor curve in `sunset-lake.js`.
- Give each side trail a permanent lowercase ID, a display name, two unused main-trail columns (`from`, `to`), a signed `rise` and one elevation offset per interior column. Negative rises lead up. The optional `style` can reuse an existing trail's artwork, such as `pine-crown`. A pair of `stops` sets the number of discovery points on the two ladders. Passage destinations use a trail ID and a world column.
- Preserve existing main-trail column numbers, trail IDs and point order. Save keys use main columns, offsets from the start of a side trail, and ladder side and stop numbers. Runtime array indices may change. The original save order is frozen in `legacy.js`. Loading is read-only until the next campfire.
- `build-atlas.js` checks links, geometry and collectibles. `stream.js` indexes locations by strip and caches nearby scenery. Keep rendering in world coordinates so returning to a trail lines up with its neighbors.
- For stacked paths, see `src/world/regions/lantern-hollow.js`. Define slopes, boxes, water and connections in world coordinates. Give each persistent discovery a permanent ID. Rebuild latched mechanisms from those IDs when loading a campfire save. Motion restarts on each visit.
- The shared physics in `src/world/engine/` runs at 120 steps per second. `hollow/play.js` queries nearby terrain and actors. `hollow/stone.js` paints static scenery into 256 × 192 cells as the camera approaches, and `hollow/life.js` draws the moving parts each frame.

Run `node --test tests/atlas.test.mjs tests/explore.test.mjs tests/engine.test.mjs` for map editing checks, then `npm test` for the full site. The atlas tests include a temporary trail that never ships in the game.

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
