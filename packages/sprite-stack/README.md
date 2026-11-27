# Sprite Stack

Optional Canvas2D rigid-asset renderer for tactical games. No battle rules, movement rules, campaign state, or character animation are changed. Zero runtime dependencies.

## Run in your browser

From this directory, use Node 20+:

```sh
npm run dev
# open http://127.0.0.1:4173
npm test
npm run assets
```

The demo offers tactical formation and single-asset views, original rover/tower assets, the original procedural vehicle, rotation/elevation/zoom/spacing controls, shadows, and local JSON import. Serve it over HTTP, not `file://`, so ES modules and assets load. Stop the server with Ctrl+C. No backend or accounts required.

## Automated browser validation and benchmark

```sh
npm install --package-lock=false
npx playwright install chromium
npm run test:browser
```

The harness uses Playwright-managed Chromium by default. To use an existing system or custom Chromium instead, skip the Playwright browser install and set `CHROMIUM_PATH` to that executable when running `npm run test:browser` (for example, `CHROMIUM_PATH=/path/to/chromium npm run test:browser` on macOS/Linux). On Linux, use `npx playwright install --with-deps chromium` if system dependencies are missing. The command generates the demo assets and starts its own loopback server on a fresh port, serving this checkout. No separate server is needed. Each run writes its own `docs/evidence/run-*/` directory (ignored by Git). It contains `run.json` with checkout provenance and any screenshots captured; a final `benchmark.json` appears only after checks and browser/server cleanup succeed. A directory without that report is partial evidence, not a pass. Browser testing requires an environment allowed to launch Chromium and open local sockets. See [status](docs/STATUS.md) for actual completion state; unexecuted checks are not claimed as passing.

## Manual visual acceptance

See the [November Chromium review](docs/review/README.md) for the first completed run and its limits. Repeat this checklist after renderer or visual changes.

The automated run checks behavior and captures a few frames; it does not judge the art. Use the served demo above and record pass, fail, or not run for each case.

1. In **Single asset inspection**, select the rover, tower and handoff vehicle in turn. With slice spacing at 1 and Crisp pixels on, sweep rotation at 10°, 35°, and 80° elevation. At zoom 0.5 and 6, look for unexpected slice seams, silhouette breakup, point-of-contact/pivot drift and inconsistent edges. Allow for framing or clipping when zoomed in; record it separately from a rendering defect. Turn Auto-rotate on near 359° and verify it passes through 0° without a stall or visible jump.
2. In **Tactical formation**, rotate through viewpoints where sprites overlap. Check that the foreground/background order stays plausible and each instance and its shadow remain grounded while the view turns. Toggle shadows and Crisp pixels to distinguish a renderer artifact from a display setting. Open `/baseline/index.html` separately for the original prototype comparison, not as evidence that the new demo passes.
3. At a 390px touch viewport (emulated or physical; record which), change rotation, elevation and zoom by touch and toggle shadows. Verify controls remain reachable and the canvas stays usable without horizontal page overflow.
4. Use **Import stack JSON** to select a valid generated embedded RGBA fixture, then display the imported entry in inspection mode. Check the rendered shape and transparent edges, not just the success message. Try malformed JSON and verify a readable error without losing the existing scene. Check the browser console for unexpected errors throughout.
5. Capture representative desktop, overlap, imported and mobile views under `docs/evidence/` or attach them to the PR. Label them with commit SHA, browser/device or emulation, asset/scene, angle, elevation and zoom. Record reproductions for any defects. Do not mark visual acceptance complete based only on harness success or synthetic timing tests.

## Minimal integration

```js
import { SpriteStackRenderer } from './src/renderer.js';
import { loadAsset } from './src/importer.js';
const asset = await loadAsset('./assets/vehicle.json');
const renderer = new SpriteStackRenderer(canvas, {grid: true});
renderer.render([{id:'prop-1',asset,x:0,y:0,z:0,rotation:45,scale:1}], {
  azimuth:35,elevation:35,zoom:3,origin:[400,300]
});
// Scene teardown, after stopping your own animation loop:
renderer.dispose();
asset.dispose();
```

See [asset format](docs/ASSETS.md), [design/integration](docs/INTEGRATION.md) and [performance](docs/PERFORMANCE.md). Asset and renderer lifetimes are separate: dispose an asset only after every consumer stops using it.
