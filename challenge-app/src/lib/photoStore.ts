// Progress photos live in their own localStorage key so the main app state
// stays tiny (a water tap shouldn't rewrite 2 MB of base64). This module is
// the only thing that touches the key — swapping it for IndexedDB later is a
// one-file change.

const KEY = 'challenges.photos.v2'

type PhotoMap = Record<string /* `${instanceId}:${dateKey}` */, string /* dataURL */>

let cache: PhotoMap | null = null

function load(): PhotoMap {
  if (cache) return cache
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? '{}') as PhotoMap
  } catch {
    cache = {}
  }
  return cache!
}

function persist(map: PhotoMap): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(map))
    cache = map
    return true
  } catch {
    cache = load() // keep cache consistent with what's actually stored
    return false
  }
}

export function photoKey(instanceId: string, dateKey: string): string {
  return `${instanceId}:${dateKey}`
}

export function getPhoto(key: string): string | undefined {
  return load()[key]
}

/** Returns false when storage is full — caller degrades to done-without-image. */
export function putPhoto(key: string, dataUrl: string): boolean {
  return persist({ ...load(), [key]: dataUrl })
}

export function removePhoto(key: string): void {
  const next = { ...load() }
  delete next[key]
  persist(next)
}

export function removePhotosFor(instanceId: string): void {
  const next: PhotoMap = {}
  for (const [k, v] of Object.entries(load())) {
    if (!k.startsWith(instanceId + ':')) next[k] = v
  }
  persist(next)
}

/** Photos of one instance, sorted by dateKey ascending. */
export function photosFor(instanceId: string): { dateKey: string; dataUrl: string }[] {
  return Object.entries(load())
    .filter(([k]) => k.startsWith(instanceId + ':'))
    .map(([k, dataUrl]) => ({ dateKey: k.slice(instanceId.length + 1), dataUrl }))
    .sort((a, b) => (a.dateKey < b.dateKey ? -1 : 1))
}

export function allPhotos(): PhotoMap {
  return { ...load() }
}

export function replaceAllPhotos(map: PhotoMap): boolean {
  return persist({ ...map })
}
