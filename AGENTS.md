# HermRetro website

This repository owns hermretro.com. The HermRetro plugin and HermRetro Recorder are separate repositories in the same T3 Code project.

## Workflow

- Discuss proposed development changes with the owner before editing. Questions alone do not authorize changes.
- Commit and push website work directly to `dev`, the default branch.
- Reserve `main` for approved releases. Promote `dev` through a pull request only when the owner approves going live.
- Obtain explicit approval before production actions, changes to credentials or permissions, or use of other real accounts. Keep credentials out of Git.

## Design

- Keep the desktop and phone layouts distinct. Check both, including short landscape and ultrawide viewports.
- Preserve crisp pixel art, the original run and jump frames, the short firefly reach and the single dance on arrival.
- Keep visible movement independent of scroll speed. Ease off the catch-up speed before the character returns to view.
- Respect reduced motion and keep navigation, installation and games usable by keyboard and touch.
- Keep labels concise. Do not add supporting UI copy without a request.

## Development

Run `npm ci` on a fresh checkout and `npm run dev` for local development. Run `npm test` before pushing.
Keep all site source assets in this repository. Do not commit the website build directory.
World 4-04 is a versioned game asset. Import it with `npm run import-game` and keep the verified export and manifest together. Edit game sources in the Hermatic project.
