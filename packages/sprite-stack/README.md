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
npm install
npx playwright install chromium
npm run dev # leave this running
# In a second terminal, from this directory:
npm run test:browser
```

The harness uses Playwright-managed Chromium by default. To use an existing system or custom Chromium instead, skip the Playwright browser install and set `CHROMIUM_PATH` to that executable when running `npm run test:browser` (for example, `CHROMIUM_PATH=/path/to/chromium npm run test:browser` on macOS/Linux). On Linux, use `npx playwright install --with-deps chromium` if system dependencies are missing. The script creates screenshots and raw benchmark JSON under `docs/evidence/`. Browser testing requires an environment allowed to launch Chromium and open local sockets. See [status](docs/STATUS.md) for actual completion state; unexecuted checks are not claimed as passing.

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
