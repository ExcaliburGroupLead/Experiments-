# Sprite Stacking Renderer — Dot Project Handoff

**Status:** Ready for engineering handoff (November 17, 2026)  
**Project owner:** User's Dot  
**Execution:** Dot orchestrates; Codex/Work implements and tests  
**Target:** Shared, reusable turn-based tactical game engine and future games  
**Repository candidate:** `https://github.com/ExcaliburGroupLead/Experiments-` (verify this is the correct current repository and locate the active game-engine project before making changes)  
**Existing prototype:** `prototype/index.html` in the accompanying ZIP.

## Mission

Take the provided single-file proof of concept through to a **production-quality, reusable sprite-stack rendering module**, with a runnable showcase, an asset import pipeline, credible performance measurements, tests, documentation, and a reviewable pull request. Own the initiative to completion; coordinate coding, validation, and iteration, rather than stopping after a planning document.

The project's strategic goal is to build a reusable turn-based game engine with game-specific combat, movement, story, art direction, and animation. Sprite stacking is *one optional rendering backend* — useful for rigid vehicles, props, terrain, buildings and environmental art — not a replacement for all 2D character animation or true 3D. Sprite stacking must not become coupled to a particular game's mechanics or art style.

## Original prototype — observed baseline

Files: original standalone `index.html` (about 4.3 KB); an optional reference screenshot `baseline-preview.png`. No packages are needed for the prototype. A Chromium headless browser smoke test using `page.set_content` rendered the canvas without JavaScript errors, with working default control labels. This is **not** a full cross-browser or performance validation.

Currently implemented:
- Procedural 40×64-pixel vehicle source, represented by 24 horizontal canvas slices.
- Rotation 0–359°, camera elevation 10–80°, slice-spacing multiplier, nearest-neighbor toggle, and automatic rotation.
- HTML canvas rendering via a per-visible-pixel `fillRect` loop, one frame per animation-frame request.
- Approximate ground-plane grid and shadow ellipse.

Known limitations / risks needing engineering investigation:
- Only one hardcoded, procedural asset; there is **no PNG slice importer**, metadata format, multiple-object scene, or package boundary.
- Rendering is pixel-by-pixel, with repeated draw calls and dynamic colors: potentially expensive at tactical-map scale. Benchmark before deciding an optimized Canvas, WebGL, or game-framework approach.
- Rectangles stay axis-aligned even when source pixel coordinates rotate; investigate gaps, aliasing, slice overlaps, perspective consistency and occlusion at different azimuths/elevations.
- No unit/integration tests, FPS instrumentation, mobile controls, reproducible source pipeline, asset licensing policy, or game-engine adapter.
- The screenshot looks like a basic blocky red-and-blue vehicle and is **not** a polished target art asset.

## Working agreements / permissions

1. First inspect the existing Experiments repository and current game-engine layout, and confirm the correct destination. Avoid duplicating modules or overwriting unrelated work.
2. Create a dedicated feature branch such as `feat/reusable-sprite-stack-renderer`, commit frequently in logical units, and publish a PR for review. The user works across multiple machines; do **not** rely on local-only changes. Do **not** force push, delete existing work, or merge the PR into the default branch without user approval.
3. Stay proactive: execute phases in order, delegate implementation and tests to Codex as available, review output, and fix issues. Only surface questions when a required permission, access dependency or genuinely consequential decision blocks forward progress. Otherwise choose and document reversible defaults.
4. Respect the host project's existing framework and build tooling. Prefer no new dependency where practical; vet third-party code and packages for safety/licensing. Do not copy proprietary sprites from games; use original/procedurally generated test assets.
5. Keep the sprite-stacking renderer independent of turn resolution, pathfinding, combat, game-specific skills, and story data. A small adapter may translate positions, elevation and facing angle from a scene into render props.
6. User approves final art direction and merge into main. Avoid scope creep into articulated-character animation, full voxel modeling, or unrelated game features.

## Implementation track

### Phase A — Audit and architecture

- Inspect repository (branches, scripts, engine framework, existing renderer and asset pipeline); locate related game project and any existing test infrastructure.
- Run and benchmark baseline demo on realistic hardware; document any visible errors and a reproducible baseline.
- Write a short decision record on graphics approach and public module interface. Establish source coordinate system, world units, layer order, camera orientation, asset scale and transparency semantics.
- Propose minimal package/module structure aligned with host project, e.g. `src/sprite-stack/{types,assets,renderer,camera,...}`. Do not overengineer.

### Phase B — Portable asset schema and loader

- Define versioned, documented asset data (JSON or TypeScript shape) for ordered PNG/RGBA slices plus metadata: dimensions, pivot/origin, world footprint, layer spacing or Z offsets, scale, orientation, and transparent pixels.
- Provide importer/loader with informative validation errors for missing, corrupt, or mismatched slices. Define explicit behavior for varying canvas dimensions or enforce a documented uniform-size constraint.
- Supply at least **two original sample assets**, one vehicle and one environmental prop (e.g. tree, rock or tower), plus the existing procedural vehicle as a test fixture.
- Make asset creation reproducible, e.g. simple documented slice-to-asset packaging script; voxel-to-slices exporter can be a stretch goal if time allows.

### Phase C — Correct rendering and scene composition

- Render arbitrary imported sprite-stack instances using consistent rotation (full 360°), adjustable camera elevation, world XYZ placement, object scaling, pivots, and transparency.
- Preserve a deliberate pixel-art aesthetic (nearest-neighbor, stable scale, no jarring holes or seams). Investigate and fix wrong ordering, slice separation and occlusion issues; clearly document intrinsic limitations of the technique.
- Make a composable demo scene with **multiple objects** placed on a simple tactical grid. Add a rotation/elevation interactive viewer and toggles to compare rendering settings. Support both asset inspection and multi-object mode.
- Optional basic light/shadow cue with no promise of physical correctness.
- Provide a small, documented external API so host games can instantiate and update an object without depending on demo HTML or gameplay code.

### Phase D — Performance and reliability

- Benchmark at 1, 10, 50, 100 and optionally 250 visible sprite-stack instances, recording FPS, frame times, canvas resolution, browser/device, and rendering settings.
- Seek **60 FPS with ~100 modest assets on a desktop test environment** as a target, not an assumption or guarantee. If not achieved, prioritize correctness and optimize; report measured limits honestly.
- Avoid uncontrolled per-frame allocation/repeated pixel extraction and excessive pixel-level draw calls if they are bottlenecks. Consider atlas/cached sprite layers or GPU instancing only when warranted by measurements.
- Cover common desktop and a mobile-viewport interaction path. Check no console errors, clear failure behavior, stable animation and cleanup/no memory leaks in sustained rotation.
- Write automated tests for metadata validation, coordinate projection, pivot/rotation behavior, array/layer ordering and error paths. Add at least one automated browser smoke test and a repeatable manual visual QA checklist.

### Phase E — Integration and delivery

- If the host game engine is ready and compatible, supply a small **opt-in adapter** and an example of a grid entity with position, elevation and facing driving the sprite-stack renderer. Do not modify core combat or pathfinding rules. If integration is premature, keep the module standalone with a precise adapter interface and integration instructions.
- Write a getting-started README, asset authoring guide, schema reference, integration example, limitations and performance report.
- Commit all working source/test files, publish a pull request on the verified repository, and link demo preview and relevant captures in the PR description if tooling permits. Do not merge before review.
- Give user a concise completion report: what was built, how to run it, what was tested and on which environments, performance results, known issues, and PR link. Indicate remaining art decisions separately.

## Definition of done — acceptance checklist

- [ ] Repo location verified; work exists in a published feature branch and a reviewable PR.
- [ ] User can run the demo locally following documented commands without guessing missing dependencies.
- [ ] Renderer is an importable, game-agnostic module, not only HTML with an inline script.
- [ ] Versioned slice-asset schema, PNG/RGBA importer, validation and authoring instructions are documented and tested.
- [ ] At least two original example stack assets render correctly plus the original vehicle fixture.
- [ ] Full 360° rotation and adjustable elevation work without major visible artifacts across representative angles and scales; known limits are documented.
- [ ] Grid demo renders multiple entities at once with correct independent transforms, pivots and plausible layering/shadows.
- [ ] Deterministic/automated unit tests, browser smoke test and manually reproducible visual QA pass.
- [ ] Performance benchmark contains real measurements for multiple visible-object counts, including settings/hardware; no fabricated FPS claims.
- [ ] External renderer API and optional integration adapter documented; game logic remains independent.
- [ ] Dot reviews Codex results, resolves obvious defects, and gives user a specific PR/demo/benchmark completion report.

## Explicit non-goals for v1

No entire tactics game; no complete 3D renderer; no sophisticated skeletal or sprite-stack character animation; no paid asset-generation dependency; no replacing normal animated 2D sprite support; no importing commercial game sprites; no unreviewed merge to default branch.

## Escalation rule

If access to GitHub/Codex/computer is missing, request the minimum required connection/permission and continue all other work. If the target engine repo or framework cannot be identified, keep development in a standalone module with clear integration hooks and present that status explicitly instead of inventing a path. For major decisions about final look-and-feel or scope, surface 2–3 grounded options with a recommendation; do not block ordinary engineering work awaiting aesthetic feedback.
