# Performance methodology and current evidence

The original handoff prototype is preserved in `baseline/index.html`. It draws every visible pixel with fillRect, allocating RGB strings and projected point arrays each frame. The new renderer caches decoded Canvas/ImageBitmap slices and uses affine drawImage commands with a reusable command pool. This removes the obvious per-pixel hot path, but no speedup is claimed until measured.

`scripts/browser-check.mjs` measures 1/10/50/100 mixed original assets, 30 warmup frames and120 sampled frames, 1000×680 backing canvas, elevation35°, azimuth advancing0.5°/frame, nearest-neighbor, shadows/grid and opaque bridging enabled. Zoom2 for1/10 assets and0.65 for50/100 keeps the formation visible. It records median/p95 CPU render submission duration (not GPU completion), observed requestAnimationFrame FPS, slice/draw counts, OS/CPU/browser and timestamp. Baseline separately records one vehicle at its original800×480; these are not equivalent scenes and must not be presented as an apples-to-apples speedup.

Target60FPS at100 modest assets is aspirational, not measured or guaranteed. Headless cloud measurements cannot establish physical mobile GPU performance. The harness checks overflow and a touch-driven shadow toggle in a 390px emulated mobile viewport. Run on target hardware before production adoption.

Current execution blocker: installed Chromium exits before browser creation with `socket() failed: Operation not permitted` in both standard and authorized elevated execution. Thus browser screenshots, real PNG smoke, visual review, sustained rotation and performance acceptance remain unverified. No fabricated timing table is included. Unit tests execute successfully. Benchmark script is ready for an environment that permits Chromium and local sockets.

## Benchmark metadata provenance

The harness records runtime-detected host OS/release/architecture, CPU model/count and memory. It records its own headless Chromium launch and that it does not configure CPU throttling; external throttling, contention, physical/virtual hosting and GPU acceleration remain unknown. It never infers cloud/Linux/software GPU from a previous run. Optional `BENCHMARK_ENVIRONMENT`, `BENCHMARK_DEVICE` and `BENCHMARK_THROTTLING` strings are labeled unverified operator-supplied notes and cannot override detected facts. A mobile-size viewport is not physical-mobile acceptance. Metadata regression tests run without a browser.
