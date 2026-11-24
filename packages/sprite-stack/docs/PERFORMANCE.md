# Performance methodology and current evidence

The original handoff prototype is preserved in `baseline/index.html`. It draws every visible pixel with fillRect, allocating RGB strings and projected point arrays each frame. The new renderer caches decoded Canvas/ImageBitmap slices and uses affine drawImage commands with a reusable command pool. This removes the obvious per-pixel hot path, but no speedup is claimed until measured.

The browser harness measures 1, 10, 50 and 100 mixed original assets on a 1000×680 backing canvas, with 35° elevation, azimuth advancing 0.5° per callback, nearest-neighbor, shadows/grid and opaque bridging. Zoom is 2 for 1/10 assets and 0.65 for 50/100.

- Each scene runs 30 warmup draws on successive animation callbacks, then 120 sampled draws. The first sampled callback starts timing; the callback after the final draw closes the last of 120 intervals. This excludes initial scheduling delay and includes the full interval following every sampled draw.
- Observed callback FPS is 120 divided by elapsed callback time in seconds; p95 callback interval in milliseconds captures slow callbacks. Both describe requestAnimationFrame cadence, not presented frames or GPU completion. CPU submission median and p95 are timed separately around the draw call.
- The unchanged 800×480 baseline renders one vehicle at default controls. The harness lets it warm up for 30 callbacks and then passively observes the same 120 full intervals without attributing CPU submission time. It is not an apples-to-apples speedup comparison.
- The timing helper times out after 60 seconds per scene, including warmup. Synthetic unit tests prove interval accounting, not performance. The browser report also records browser/host metadata, timestamp, and final object/slice/draw counts.

A target of 60 FPS at 100 modest assets is aspirational, not measured or guaranteed. Headless cloud measurements cannot establish physical mobile GPU performance. The harness checks overflow and a touch-driven shadow toggle in a 390px emulated mobile viewport. Run on target hardware before production adoption.

Current execution blocker: installed Chromium exits before browser creation with `socket() failed: Operation not permitted` in both standard and authorized elevated execution. Thus browser screenshots, real PNG smoke, visual review, sustained rotation and performance acceptance remain unverified. No fabricated timing table is included. Unit tests execute successfully. Benchmark script is ready for an environment that permits Chromium and local sockets.

## Benchmark metadata provenance

The harness records runtime-detected host OS/release/architecture, CPU model/count and memory. It records its own headless Chromium launch and that it does not configure CPU throttling; external throttling, contention, physical/virtual hosting and GPU acceleration remain unknown. It never infers cloud/Linux/software GPU from a previous run. Optional `BENCHMARK_ENVIRONMENT`, `BENCHMARK_DEVICE` and `BENCHMARK_THROTTLING` strings are labeled unverified operator-supplied notes and cannot override detected facts. A mobile-size viewport is not physical-mobile acceptance. Metadata regression tests run without a browser.

The checkout SHA comes from local Git `HEAD`; dirty status includes untracked, non-ignored files. If Git cannot provide either value, the corresponding field is null. The harness serves its package directory on an OS-assigned loopback port, and Git provenance is collected from the same directory. Do not modify the checkout mid-run. A GitHub pull-request job may test a merge commit rather than the branch tip. Do not substitute a branch or PR-head SHA for the actual checkout SHA. Keep each run's screenshots with its own `run.json` and completed `benchmark.json`; partial runs do not have a completed report.
