# Chromium review · November 27, 2026

[Desktop demo](demo.webp) · [390 px emulated touch](mobile.webp) · [Original baseline](original.webp) · [Authored PNG pixel fixture](authored-png.png)

Tested source: all 34 package paths exported from `cd6f46ce5527af9340730bf5a6b898ad52c031fd` and matched against their Git blob hashes before running the original smoke. The expanded run added only the two browser harness files in this checkpoint; runtime, demo, generated asset source, baseline and benchmark workloads remained unchanged. That run used a private file export, not a Git checkout: the raw [run metadata](run.json) and [benchmark JSON](benchmark.json) correctly leave checkout SHA and dirty status null. The desktop, original and mobile preview images are resized captures, not standalone demos.

- **Tests:** all 59 Node tests on Node 24.22.3, Chromium 158.0.8127.0 using Playwright 1.62.1 and `@sparticuz/chromium` 158.0.0 as an executable, Linux x64 on an AMD EPYC 9V74 host with 9 logical CPUs visible. No hardware acceleration or external contention assumptions. Browser covered startup, scene/inspection controls, rotation wrapping/180-frame progression, RGBA picker success/error, stop/restart/dispose, and no uncaught page errors.
- **Authored assets:** packed two distinct 8×8 PNGs via the CLI; served the nested manifest and files over the owned HTTP server. Verified exact red-only, green-over-red, green-only and transparent destination pixels and two draw calls. The RGBA picker separately rendered both layer colors and retained selection after a malformed file.
- **Baseline:** verified a successful HTTP response and an actual 800×480 vehicle at 35° and 125°, with 6,545 primary-color mask positions moving and the exact mask restored at 35°. A 404 and a grid-only page failed the preflight during QA. The baseline source is unchanged.
- **Visual sweep:** captured the nine-object formation at nine azimuths across 10°, 35° and 80° elevations, plus 108 inspection combinations with all three assets, six azimuths and zoom 0.5 or 6. Reviewing representative frames showed intact silhouettes and plausible grounding/order. Depth compression can obscure objects behind others at shallow elevation by design. High zoom shows pixel stair-stepping; optional opaque slice bridging is not a replacement for a depth buffer or correct translucent compositing. In a 390 px emulated touch viewport, rotation, elevation, zoom and shadows responded to touch with no horizontal overflow. No physical device or other browser engine tested.

## Measured frame cadence

1000×680, mixed procedural assets, 35° elevation, rotating azimuth, nearest-neighbor, grid/shadows/bridging on, 30 warmup and 120 sampled callbacks. CPU submission times exclude GPU completion.

| Instances | Observed callback FPS | p95 callback interval | p95 CPU submission | Draw calls in final sample |
|---:|---:|---:|---:|---:|
| 1 | 60.0 | 16.8 ms | 0.3 ms | 40 |
| 10 | 60.0 | 16.8 ms | 1.2 ms | 580 |
| 50 | 60.0 | 16.8 ms | 3.1 ms | 1,950 |
| 100 | 52.6 | 33.3 ms | 18.6 ms | 3,900 |

The 100-object workload was also 52.6 callback FPS in the unmodified harness, with 33.3 ms p95. The preserved single-vehicle baseline at 800×480 was about 60 callback FPS, 16.8 ms p95, under its own settings. It is not a like-for-like comparison or a measured speedup. For maps that need 100 active props, profile the actual view and device first; prefer viewport culling or cached decorative props before changing backends.
