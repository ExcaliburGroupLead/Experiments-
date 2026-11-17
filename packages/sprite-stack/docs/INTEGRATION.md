# ADR: optional affine Canvas2D stack renderer

## Repository audit

Verified `ExcaliburGroupLead/Experiments-` with push access, default `claude/app-development-plan-yQCyy`, baseline commit `41a6764047732d382dde9559bf6ee9eb85869b77`. It contains a mixed pnpm workspace but no tactical engine on that branch. This package does not alter root configuration or unrelated applications. The separate `ExcaliburGroupLead/fe7-tactical-prototype` manifest uses Phaser; embedding here without that game's camera/scene contract would be speculative. The handoff permits a standalone deliverable. No game mechanics changed.

## Decision

Use portable ES modules and Canvas2D whole-slice affine transforms rather than one fillRect per source pixel per frame. Decode once during loading. Reuse pooled draw commands across frames. Only the supplied canvas is cleared. Host owns canvas size, loop and assets. A later WebGL backend can share descriptors without changing battle simulation.

Camera azimuth rotates XY around origin; elevation10–80° projects ground Y by sin(elevation) and height by -cos(elevation). Instance rotation is degrees, XYZ world units, scale positive, pivot source-pixel coordinates. Camera zoom is positive world-to-screen scale, origin screen pixels. Browser canvas backing dimensions are the explicit render resolution. Demo scales that to available CSS width.

Layer commands sorted far-to-near by slice-center depth, stable ties. Nearest-neighbor default preserves discrete pixels. Optional `bridgeSlices:true` repeats opaque planes downward to approximate sidewalls and fill spaced-slice gaps (64-screen-pixel cap). Default false preserves partial-alpha semantics. Demo deliberately uses true with opaque fixtures. Ground shadows are approximate ellipses, not lights or geometry.

## Limitations

Not a full voxel z-buffer. Intersecting volumes or very large overlapping footprints may sort incorrectly; use nonintersecting rigid props and validate intended scenes. Sparse layers create visible gaps with bridging off; bridging is approximate and should not be used on translucent assets. Extreme spacing/zoom beyond its cap may show gaps. No perspective camera, skeletal animation, collision, pathfinding or combat. PNG decode depends on modern browser createImageBitmap.

## Safe tactical-engine adapter boundary

Host maps read-only render snapshots into `{id,asset,x,y,z,rotation,scale}`. Convert grid cells using existing tile world size, not a new movement model. Host camera maps to `{azimuth,elevation,zoom,origin}`. Put renderer output on a dedicated presentation canvas or texture; keep hit testing, grid occupancy, movement, turn state and forecasts in the original engine. Layer terrain/units/portraits/UI explicitly; do not hide or replace those systems to add this renderer. Feature flag starts off, fallback remains existing sprites. Call render after simulation updates and dispose during scene shutdown. No modification of the separate game repository is included or implied.
