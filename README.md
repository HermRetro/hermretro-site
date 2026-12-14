# HermRetro site

The standalone website for hermretro.com. The sunset scene, character sprites, fonts and game demos are included here. The HermRetro plugin and a running Hermes installation are optional for browsing.

## Local development

Use Node.js 22.18 or newer and npm.

```sh
npm ci
npm run dev
```

## Verification

Install the Chromium test browser once per Playwright version, then run the production build and tests.

```sh
npx playwright-core install chromium --only-shell
npm test
```

The tests load the built site from disk in Chromium with external traffic blocked. They cover responsive layouts, controls, the sample games and the journey to the lighthouse. The sample games run in JavaScript. They do not use Game Boy ROMs.

## Releases

Work goes directly to `dev`. The owner approves each promotion from `dev` into `main`. The static build is produced by `npm run build` in `dist/`. Deployment is separate from the local build.
