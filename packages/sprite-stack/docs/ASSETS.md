# Asset schema v1

JSON object: `version:1`, optional `name`, integer `width` and `height` (1–512), `pivot:[x,y]` in source pixels, positive `footprint:[w,h]` in world units, positive finite `spacing`, `orientation:'+y'`, and `slices` ordered bottom to top.

Each slice is `{format:'rgba',data:[r,g,b,a,...]}` (exact width×height×4 integer bytes) or `{format:'png',src:'slice-000.png'}`. PNGs must all have the declared dimensions. Transparent pixels use alpha0; partial alpha is retained. Straight RGBA is supplied to browser ImageData; native Canvas compositing handles alpha. Source X goes right, Y down, positive Z up. One source pixel equals one world unit at instance scale1. Footprint describes intended ground occupancy; renderer never changes game occupancy.

Limits: 256 slices, 4,194,304 decoded pixels per asset, 64MiB per download. Only same-origin HTTP(S) URLs, no credentials/redirects; host assets beside the application. `loadAsset(source,{baseURL,signal})` accepts a URL or descriptor. Failures include invalid schema, unavailable files, corrupt PNG, mismatched dimensions and aborted loading; successfully decoded resources are freed on failure. Browser demo accepts embedded RGBA JSON only to avoid ambiguous relative paths from local file selection.

```sh
npm run assets # deterministic original vehicle/tower and handoff baseline fixtures
node scripts/pack-png-slices.mjs assets/my-prop 32 32 1 bottom.png middle.png top.png
```

PNG argument order is explicitly bottom to top, never lexical filename order. Packaging validates signatures/dimensions then writes uniform slice names and asset.json. Imported PNG files still undergo actual browser decoding before rendering. Generated assets are original procedural fixtures released CC0; no third-party or proprietary art is included. The baseline geometry reproduces the user-provided prototype for comparison.
