import { buildBackup, convertV1, parseBackup } from './backup'
import { emptyState, type AppStateV2 } from './types'
import { openStorage as openLegacy, STATE_KEY, PHOTO_KEY, JOURNAL_KEY, LEGACY_KEY } from './legacyStorage'
import { replacePhotoView } from './photoStore'
export { STATE_KEY, PHOTO_KEY, JOURNAL_KEY, LEGACY_KEY }
export const DATABASE = 'challenge-tracker'
export const OBJECT_STORE = 'snapshots'
type Photos = Record<string, string>
type Meta = { revision: number; state: AppStateV2 }
type Writer = { readonly canWrite: boolean; readonly message: string | null }

function connect(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let failed = false
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(OBJECT_STORE)
    request.onerror = () => reject(request.error)
    request.onblocked = () => { failed = true; reject(new Error('Close older tabs and reload to open storage.')) }
    request.onsuccess = () => {
      const db = request.result
      if (failed) { db.close(); return }
      db.onversionchange = () => db.close()
      resolve(db)
    }
  })
}
function read(db: IDBDatabase): Promise<{ meta: Meta | undefined; photos: Photos }> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(OBJECT_STORE, 'readonly'), store = tx.objectStore(OBJECT_STORE)
    const meta = store.get('meta'), photos = store.get('photos')
    tx.oncomplete = () => resolve({ meta: meta.result, photos: photos.result === undefined ? {} : photos.result })
    tx.onabort = () => reject(tx.error ?? new Error('Read aborted'))
  })
}
function validate(state: AppStateV2, photos: Photos) {
  const backup = parseBackup(JSON.stringify(buildBackup(state, photos)))
  if (backup.kind !== 'v2') throw new Error('Invalid saved data')
  return backup.state
}

/** Atomically commits metadata and photos. UI/cache advance only on complete.
 * Strict durability is a browser hint, not a guarantee against hardware loss.
 * Source: https://www.w3.org/TR/IndexedDB/#transaction-concept */
export async function openStorage(writer: Writer) {
  const legacy = openLegacy(writer)
  let state = emptyState(), photos: Photos = {}, revision: number | undefined
  let db: IDBDatabase | undefined, error: string | null = null, blocked = false
  let raw: unknown = null
  let validSnapshot = false
  let databaseHasData = false
  const cleanupLegacy = () => {
    // Only after IDB commit: old app versions must not silently edit stale data.
    // A failed cleanup is harmless to IDB and retried on the next writer boot.
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify({ version: 3, storage: 'IndexedDB:challenge-tracker' }))
      for (const key of [PHOTO_KEY, JOURNAL_KEY, LEGACY_KEY, LEGACY_KEY + '.migrated']) localStorage.removeItem(key)
    } catch { error = 'Progress saved, but an older local-storage copy could not be removed. Enable site storage and reload before erasing all data.' }
  }
  const commit = async (next: AppStateV2, nextPhotos?: Photos, replace = false): Promise<boolean> => {
    if (!writer.canWrite || !db || (blocked && !replace)) return false
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db!.transaction(OBJECT_STORE, 'readwrite', { durability: 'strict' })
        const store = tx.objectStore(OBJECT_STORE)
        let conflict = false
        const abort = () => { try { tx.abort() } catch { /* already complete */ } }
        window.addEventListener('pagehide', abort)
        const finish = () => window.removeEventListener('pagehide', abort)
        tx.oncomplete = () => { finish(); resolve() }
        tx.onabort = () => { finish(); reject(conflict ? new Error('Progress changed in another tab. Reload before editing.') : tx.error ?? new Error('Save interrupted')) }
        const current = store.get('meta')
        current.onsuccess = () => {
          try {
            if (!writer.canWrite || current.result?.revision !== revision) { conflict = true; abort(); return }
            store.put({ revision: (revision ?? 0) + 1, state: next }, 'meta')
            if (nextPhotos !== undefined) store.put(nextPhotos, 'photos')
            // Old localStorage remains the recovery source until this transaction
            // commits. Do not retain a hidden duplicate after delete/erase.
            store.delete('upgrade-source')
          } catch { abort() }
        }
      })
      revision = (revision ?? 0) + 1
      state = next
      validSnapshot = true
      if (nextPhotos !== undefined) photos = nextPhotos
      replacePhotoView(photos)
      error = null; blocked = false
      cleanupLegacy()
      return true
    } catch (cause) {
      // Quota/transaction failures do not poison unrelated future writes.
      // IndexedDB abort preserves the complete previous snapshot automatically.
      error = cause instanceof Error && cause.message.includes('another tab') ? cause.message
        : 'Changes were not saved. Browser storage may be full or unavailable. Your previous progress is intact; export a backup and retry.'
      if (error.includes('another tab')) blocked = true
      return false
    }
  }
  try {
    db = await connect()
    const saved = await read(db); raw = saved
    databaseHasData = saved.meta !== undefined || saved.photos === null || Object.keys(saved.photos).length > 0
    if (databaseHasData) {
      revision = saved.meta!.revision
      state = validate(saved.meta!.state, saved.photos); photos = saved.photos
      validSnapshot = true
      if (!Number.isSafeInteger(revision) || revision < 1) throw new Error('Invalid revision')
      if (writer.canWrite) cleanupLegacy()
    } else {
      state = legacy.state
      if (legacy.error && writer.canWrite) throw new Error(legacy.error)
      photos = JSON.parse(localStorage.getItem(PHOTO_KEY) ?? '{}')
      const v1 = localStorage.getItem(LEGACY_KEY)
      if (!localStorage.getItem(STATE_KEY) && v1) {
        const parsed = parseBackup(v1)
        if (parsed.kind !== 'v1') throw new Error('Invalid legacy data')
        if (parsed.v1.startDate) {
          const converted = convertV1(parsed.v1)
          state = { ...emptyState(), instances: { [converted.instance.id]: converted.instance }, counters: { tasksCompleted: converted.tasksCompleted, daysCompleted: converted.daysCompleted, challengesFinished: 0 } }
          photos = converted.photos
        }
      }
      validate(state, photos)
      if (writer.canWrite && !await commit(state, photos)) blocked = true
    }
  } catch {
    blocked = true
    error = 'Saved data could not be opened or needs recovery. It has been preserved. Export recovery data in Settings before restoring a backup.'
  }
  replacePhotoView(photos)
  return {
    get state() { return state },
    get error() { return error ?? writer.message },
    block(message: string) { error = message; blocked = true },
    commit,
    close() { db?.close() },
    recoveryBlob(): Blob {
      if (databaseHasData && !validSnapshot) return new Blob([JSON.stringify({ format: 'challenge-app-idb-recovery', raw })], { type: 'application/json' })
      if (revision !== undefined) {
        if (!validSnapshot) return new Blob([JSON.stringify({ format: 'challenge-app-idb-recovery', raw })], { type: 'application/json' })
        return new Blob([JSON.stringify(buildBackup(state, photos), null, 2)], { type: 'application/json' })
      }
      return legacy.recoveryBlob()
    },
  }
}
