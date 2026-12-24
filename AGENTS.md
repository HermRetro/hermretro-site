# HermRetro website

This repository owns hermretro.com. The HermRetro plugin and HermRetro Recorder are separate repositories in the same T3 Code project.

## Workflow

- Discuss proposed development changes with the owner before editing. Questions alone do not authorize changes.
- Start from the latest `origin/main` and push approved website work directly to `main`. Use it for local previews too. Leave `production` to the release workflow.
- A request to release the website authorizes publishing a stable GitHub release and its automatic deployment to hermretro.com. Plugin releases are separate. Ordinary pushes, previews and questions leave production alone.
- For a website release, follow “Release and rollback” in README.md. Use `npm run release` to preview the next 0.0.x version and notes, then `npm run release -- --prepare` to pin the latest stable game, then `npm run release -- --publish` once the four browser checks pass. Only override the version when requested. Verify Cloudflare and the live checks before reporting success.
- Obtain explicit approval before production actions, changes to credentials or permissions, or use of other real accounts. Keep credentials out of Git.

## Design

- Keep the desktop and phone layouts distinct. Check both, including short landscape and ultrawide viewports.
- Preserve crisp pixel art, the original run and jump frames, the short firefly reach and the single dance on arrival.
- Keep picking a game smooth: a pick fades finished sheets and never waits for painting on the page.
- Nothing follows the pointer and nothing scrolls sideways.
- Keep visible movement independent of scroll speed. Ease off the catch-up speed before the character returns to view.
- Respect reduced motion and keep navigation, installation and games usable by keyboard and touch.
- Keep labels concise. Do not add supporting UI copy without a request.

## Development

Run `npm ci` on a fresh checkout and `npm run dev` for local development. Run `npm test` before pushing.
Keep all site source assets in this repository. Do not commit the website build directory.
World 4-04 is a versioned game asset. Use only its latest verified stable GitHub release during website release preparation and keep the verified export and manifest together. Edit game sources in the Hermatic project.
