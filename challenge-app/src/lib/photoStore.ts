// Read-only committed photo view; IndexedDB hydration/transactions update it.
type PhotoMap = Record<string, string>
let view: PhotoMap = {}
// Updated only after a complete IndexedDB transaction or validated hydration.
export function replacePhotoView(photos: PhotoMap) { view = { ...photos } }
function load(): PhotoMap { return view }

export function photoKey(instanceId: string, dateKey: string): string {
  return `${instanceId}:${dateKey}`
}

export function getPhoto(key: string): string | undefined {
  return load()[key]
}

/** Photos of one instance, sorted by dateKey ascending. */
export function photosFor(instanceId: string): { dateKey: string; dataUrl: string }[] {
  return Object.entries(load())
    .filter(([k]) => k.startsWith(instanceId + ':'))
    .map(([k, dataUrl]) => ({ dateKey: k.slice(instanceId.length + 1), dataUrl }))
    .sort((a, b) => (a.dateKey < b.dateKey ? -1 : 1))
}

export function allPhotos(): PhotoMap {
  // Mutation/export callers must distinguish an unreadable map from no photos.
  return { ...view }
}
