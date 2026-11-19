// Keep the range's maximum at 360 so valid fractional angles below it are not clamped.
export function advanceRotation(degrees, deltaSeconds) {
  return (degrees + deltaSeconds * 30) % 360;
}
