// Progress photos live in their own localStorage key so the main app state
// stays tiny (a water tap shouldn't rewrite 2 MB of base64). This module is
// read-only view. All writes go through storage.ts so multi-key changes can
// retain a recovery journal. Reads are uncached to avoid stale cross-tab photos.

const KEY = 'challenges.photos.v2'

type PhotoMap = Record<string /* `${instanceId}:${dateKey}` */, string /* dataURL */>

function readPhotos(): PhotoMap {
  const value = JSON.parse(localStorage.getItem(KEY) ?? '{}')
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
    !Object.values(value).every((photo) => typeof photo === 'string')) throw new Error('Unreadable photos')
  return value
}

function load(): PhotoMap {
  try { return readPhotos() } catch { return {} }
}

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
  return { ...readPhotos() }
}
