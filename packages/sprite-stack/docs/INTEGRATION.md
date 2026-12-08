# ADR: optional affine Canvas2D stack renderer

## Repository audit

Verified `ExcaliburGroupLead/Experiments-` with push access, default `claude/app-development-plan-yQCyy`, baseline commit `41a6764047732d382dde9559bf6ee9eb85869b77`. It contains a mixed pnpm workspace but no tactical engine on that branch. This package does not alter root configuration or unrelated applications. The separate `ExcaliburGroupLead/fe7-tactical-prototype` manifest uses Phaser; embedding here without that game's camera/scene contract would be speculative. The handoff permits a standalone deliverable. No game mechanics changed.

## Decision

Use portable ES modules and Canvas2D whole-slice affine transforms rather than one fillRect per source pixel per frame. Decode once during loading. Reuse pooled draw commands across frames. Only the supplied canvas is cleared. Host owns canvas size, loop and assets. A later WebGL backend can share descriptors without changing battle simulation.

Camera azimuth rotates XY around origin; elevation (1–89°) projects ground Y by sin(elevation) and height by -cos(elevation). Instance rotation is degrees, XYZ world units, scale positive, pivot source-pixel coordinates. Camera zoom is positive world-to-screen scale, origin screen pixels. Browser canvas backing dimensions are the explicit render resolution. Demo scales that to available CSS width.

Layer commands sorted far-to-near by slice-center depth, stable ties. Nearest-neighbor default preserves discrete pixels. Optional `bridgeSlices:true` repeats opaque planes downward to approximate sidewalls and fill spaced-slice gaps (64-screen-pixel cap). Default false preserves partial-alpha semantics. Demo deliberately uses true with opaque fixtures. Ground shadows are approximate ellipses, not lights or geometry.

## Limitations

Not a full voxel z-buffer. Intersecting volumes or very large overlapping footprints may sort incorrectly; use nonintersecting rigid props and validate intended scenes. Sparse layers create visible gaps with bridging off; bridging is approximate and should not be used on translucent assets. Extreme spacing/zoom beyond its cap may show gaps. No perspective camera, skeletal animation, collision, pathfinding or combat. PNG decode depends on modern browser createImageBitmap.

## Safe tactical-engine adapter boundary

Host maps read-only render snapshots into `{id,asset,x,y,z,rotation,scale}`. Convert grid cells using existing tile world size, not a new movement model. Host camera maps to `{azimuth,elevation,zoom,origin}`. Put renderer output on a dedicated presentation canvas or texture; keep hit testing, grid occupancy, movement, turn state and forecasts in the original engine. Layer terrain/units/portraits/UI explicitly; do not hide or replace those systems to add this renderer. Feature flag starts off, fallback remains existing sprites. Call render after simulation updates and dispose during scene shutdown. No modification of the separate game repository is included or implied.

## Aligning an overlay with a flat board

Square board coordinates are not the renderer's ground coordinates: elevation compresses the rotated ground Y axis. Treat the host's existing tile centers as the source of truth. For an untransformed overlay canvas without padding or borders, convert a tile's viewport-relative CSS center to canvas bitmap coordinates using the actual canvas rectangle and backing dimensions. Use the same bitmap units for the renderer camera's origin and zoom. If the host uses CSS rotation or skew, first invert that transform rather than using the rectangle alone.

For a ground anchor at `z = 0`, the inverse projection is:

```js
function groundAnchor([sx, sy], { azimuth, elevation, zoom, origin: [ox, oy] }) {
  const a = azimuth * Math.PI / 180;
  const e = elevation * Math.PI / 180;
  const rx = (sx - ox) / zoom;
  const ry = (sy - oy) / (zoom * Math.sin(e));
  return [
    Math.cos(a) * rx + Math.sin(a) * ry,
    -Math.sin(a) * rx + Math.cos(a) * ry,
  ];
}
```

For example, with 32 px tiles, an origin at the first tile's center (100, 140), zero azimuth, 35° elevation and zoom 1, tile (3, 4) should anchor at (196, 268). Passing the raw tile offsets (96, 128) as world coordinates instead lands at (196, 213.42). Use the inverse for the ground pivot, then let the renderer project the sprite's vertical layers normally. Recompute the mapping whenever the host resizes, scrolls the board relative to the overlay, or moves its camera.

Use a dedicated canvas with `{ background: '', grid: false }` to leave the board visible. Make the decorative canvas non-focusable, use `aria-hidden="true"` and `pointer-events: none`, and keep interactive unit and tile controls in the host. Read host snapshots without writing back to simulation or saves.

For a first, opt-in integration check, render one original prop. Check its base at three non-collinear tile centers, including a far row, before and after resize. Replay the same move/end-turn sequence with the overlay off and on, separately for keyboard and touch; compare selected cells, turns, and final state. Verify reset and scene exit remove the overlay without changing host state. These are suggested host-side checks, not evidence that any campaign has been integrated.

### Registering ground contact in authored slices

Tile alignment and asset registration are separate. The PNG packer sets
`asset.json`'s `pivot` to the full image center every time it runs. If an
asymmetric prop's intended ground point is elsewhere, record its source-pixel
coordinates on the bottom slice and apply that pivot to the manifest **after
packing**. Keep the intended pivot with the art and recheck it on repack. Use a
bottom layer anchored at ground height for this comparison.

For a simple control, put a marker at (10, 23) on a 32 × 32 test slice. At
35° elevation and zoom 2, the default (16, 16) pivot can move that marker up
to 14 horizontal backing pixels from the target over four quarter turns.
With pivot (10, 23), the same transform lands the marker on the target at
all four turns. This is transform evidence, not a browser/device result.
Disable the optional shadow during the check; it is not a registration
marker. For a host review, repeat after resizing, then verify the same
commands still produce identical game state with the decorative overlay
off and on. No change to tile occupancy, input, or rules is required.
