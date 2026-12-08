/** Degrees throughout. World +X right, +Y down the map, +Z up. */
export const radians = degrees => degrees * Math.PI / 180;
export function normalizeAngle(degrees) { return ((degrees % 360) + 360) % 360; }
export function validateCamera(camera = {}) {
  const {azimuth = 0, elevation = 35, zoom = 1, origin = [0, 0]} = camera;
  if (![azimuth, elevation, zoom, ...origin].every(Number.isFinite) || origin.length !== 2 || elevation < 1 || elevation > 89 || zoom <= 0) {
    throw new RangeError('Camera requires finite azimuth, elevation 1–89°, positive zoom and origin [x,y]');
  }
  return {azimuth, elevation, zoom, origin};
}
export function projectPoint(x, y, z = 0, camera = {}) {
  const c = validateCamera(camera), a = radians(c.azimuth), e = radians(c.elevation);
  const rx = x * Math.cos(a) - y * Math.sin(a), ry = x * Math.sin(a) + y * Math.cos(a);
  return [c.origin[0] + rx * c.zoom, c.origin[1] + (ry * Math.sin(e) - z * Math.cos(e)) * c.zoom];
}
/** Rotate source coordinates around asset pivot, then translate to world coordinates. */
export function transformPoint(x, y, z, instance) {
  const {asset, rotation = 0, scale = 1} = instance;
  const a = radians(rotation), px = (x - asset.pivot[0]) * scale, py = (y - asset.pivot[1]) * scale;
  return [(instance.x ?? 0) + px * Math.cos(a) - py * Math.sin(a), (instance.y ?? 0) + px * Math.sin(a) + py * Math.cos(a), (instance.z ?? 0) + z * scale];
}
export function depthAt(x, y, z, camera = {}) {
  const a = radians(camera.azimuth ?? 0), e = radians(camera.elevation ?? 35);
  return (x * Math.sin(a) + y * Math.cos(a)) * Math.cos(e) + z * Math.sin(e);
}
/** Stable painter ordering; equal depths preserve source order. Not a geometry z-buffer. */
export function compareLayers(a, b) { return a.depth - b.depth || a.order - b.order; }
