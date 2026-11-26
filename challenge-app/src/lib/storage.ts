import { buildBackup, convertV1, parseBackup } from './backup'
import { emptyState, type AppStateV2 } from './types'
import { openStorage as openLegacy, STATE_KEY, PHOTO_KEY, JOURNAL_KEY, LEGACY_KEY } from './legacyStorage'
import { replacePhotoView } from './photoStore'
export { STATE_KEY, PHOTO_KEY, JOURNAL_KEY, LEGACY_KEY }
export const DATABASE = 'challenge-tracker'
export const OBJECT_STORE = 'snapshots'
type Photos = Record<string, string>
type Meta = { revision: unknown; state: AppStateV2 }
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
  // The observed token is used only for conflict detection. Never calculate
  // the next counter from malformed persisted values (including string/NaN).
  let observedRevision: unknown
  let observedMetaPresent = false
  let db: IDBDatabase | undefined, error: string | null = null, blocked = false
  let raw: unknown = null
  let readComplete = false
  let validSnapshot = false
  let databaseHasData = false
  // A migration marker is a pointer, never progress or a recoverable backup.
  const legacyRemnants = () => {
    const values: Record<string, string> = {}
    try {
      for (const key of [STATE_KEY, PHOTO_KEY, JOURNAL_KEY, LEGACY_KEY, LEGACY_KEY + '.migrated']) {
        const value = localStorage.getItem(key)
        if (value === null) continue
        try {
          const parsed = JSON.parse(value)
          if (key === STATE_KEY && parsed?.version === 3 && parsed?.storage === 'IndexedDB:challenge-tracker' && Object.keys(parsed).length === 2) continue
          if (key === PHOTO_KEY && parsed && typeof parsed === 'object' && Object.keys(parsed).length === 0) continue
        } catch { /* preserve genuinely read malformed bytes */ }
        values[key] = value
      }
    } catch { /* inaccessible local storage cannot be exported */ }
    return values
  }
  const recoveryKind = (): 'available' | 'partial' | 'unavailable' => {
    if (validSnapshot || (readComplete && databaseHasData)) return 'available'
    if (Object.keys(legacyRemnants()).length) return readComplete ? 'available' : 'partial'
    return 'unavailable'
  }
  const cleanupLegacy = () => {
    // Only after IDB commit: old app versions must not silently edit stale data.
    // A failed cleanup is harmless to IDB and retried on the next writer boot.
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify({ version: 3, storage: 'IndexedDB:challenge-tracker' }))
      for (const key of [PHOTO_KEY, JOURNAL_KEY, LEGACY_KEY, LEGACY_KEY + '.migrated']) localStorage.removeItem(key)
    } catch { error = 'Progress saved, but an older local-storage copy could not be removed. Enable site storage and reload before erasing all data.' }
  }
  const commit = async (next: AppStateV2, nextPhotos?: Photos, replace = false): Promise<boolean> => {
    if (!writer.canWrite || !db || !readComplete || (blocked && !replace)) return false
    const scalarToken = observedRevision === null || ['undefined', 'string', 'number', 'boolean', 'bigint'].includes(typeof observedRevision)
    const nextRevision = revision === undefined ? 1 : revision + 1
    if (!scalarToken || !Number.isSafeInteger(nextRevision) || nextRevision < 1) {
      error = 'The saved revision cannot be advanced safely. No data was changed. Export recovery data and use a compatible app version before retrying.'
      return false
    }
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
            if (!writer.canWrite || (current.result !== undefined) !== observedMetaPresent || !Object.is(current.result?.revision, observedRevision)) { conflict = true; abort(); return }
            store.put({ revision: nextRevision, state: next }, 'meta')
            if (nextPhotos !== undefined) store.put(nextPhotos, 'photos')
            // Old localStorage remains the recovery source until this transaction
            // commits. Do not retain a hidden duplicate after delete/erase.
            store.delete('upgrade-source')
          } catch { abort() }
        }
      })
      revision = nextRevision
      observedRevision = nextRevision
      observedMetaPresent = true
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
    const saved = await read(db); raw = saved; readComplete = true
    observedMetaPresent = saved.meta !== undefined
    observedRevision = saved.meta?.revision
    revision = typeof observedRevision === 'number' && Number.isSafeInteger(observedRevision) && observedRevision >= 1 ? observedRevision : undefined
    databaseHasData = saved.meta !== undefined || saved.photos === null || Object.keys(saved.photos).length > 0
    if (databaseHasData) {
      state = validate(saved.meta!.state, saved.photos); photos = saved.photos
      if (revision === undefined) throw new Error('Invalid revision')
      validSnapshot = true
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
    if (!readComplete) {
      db?.close(); db = undefined
      error = 'Active progress and photos could not be read and could not be exported. No data was changed. Close other tabs and reload with a compatible app version. Do not clear site data; restore and erase are blocked until storage can be read.'
    } else {
      error = 'Saved data needs recovery. It has been preserved. Export readable recovery data in Settings before restoring a backup.'
    }
  }
  replacePhotoView(photos)
  return {
    get state() { return state },
    get recoveryKind() { return recoveryKind() },
    get canExportBackup() { return validSnapshot },
    get error() { return error ?? writer.message },
    block(message: string) { error = message; blocked = true },
    commit,
    close() { db?.close() },
    recoveryBlob(): Blob {
      const kind = recoveryKind()
      if (kind === 'unavailable') throw new Error('Active data could not be exported. Close other tabs and reload with a compatible app version; do not clear site data.')
      if (kind === 'partial') return new Blob([JSON.stringify({
        format: 'challenge-app-partial-recovery', activeSnapshotExported: false,
        warning: 'Partial legacy remnants only. Active IndexedDB progress and photos were inaccessible and are NOT included. This is not a complete or portable backup.',
        legacy: legacyRemnants(),
      }, null, 2)], { type: 'application/json' })
      if (databaseHasData && !validSnapshot) return new Blob([JSON.stringify({ format: 'challenge-app-idb-recovery', raw })], { type: 'application/json' })
      if (revision !== undefined) {
        if (!validSnapshot) return new Blob([JSON.stringify({ format: 'challenge-app-idb-recovery', raw })], { type: 'application/json' })
        return new Blob([JSON.stringify(buildBackup(state, photos), null, 2)], { type: 'application/json' })
      }
      return legacy.recoveryBlob()
    },
  }
}
