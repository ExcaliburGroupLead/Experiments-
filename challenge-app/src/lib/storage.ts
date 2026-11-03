import type { AppStateV2 } from './types'
import { emptyState } from './types'
import { buildBackup, parseBackup } from './backup'

export const STATE_KEY = 'challenges.v2'
export const PHOTO_KEY = 'challenges.photos.v2'
export const JOURNAL_KEY = 'challenges.restore.pending'
export const LEGACY_KEY = 'seventyFiveHard.v1'
type RawSnapshot = { state: string | null; photos: string | null }

function read(): RawSnapshot {
  return { state: localStorage.getItem(STATE_KEY), photos: localStorage.getItem(PHOTO_KEY) }
}
function decode(raw: RawSnapshot): AppStateV2 {
  const envelope = raw.state === null ? { state: emptyState(), version: 2 } : JSON.parse(raw.state)
  if (envelope.version !== 2) throw new Error('Unsupported storage version')
  const parsed = parseBackup(JSON.stringify(buildBackup(envelope.state, JSON.parse(raw.photos ?? '{}'))))
  if (parsed.kind !== 'v2') throw new Error('Invalid storage')
  return parsed.state
}
function put(key: string, value: string | null) {
  if (value === null) localStorage.removeItem(key)
  else localStorage.setItem(key, value)
}

/** One tab's last known snapshot. Never silently replace unreadable or newer data. */
export function openStorage(writer: { readonly canWrite: boolean; readonly message: string | null }) {
  let expected: RawSnapshot = { state: null, photos: null }
  let state = emptyState()
  let error: string | null = null
  try {
    expected = read()
    state = decode(expected)
    if (localStorage.getItem(JOURNAL_KEY)) {
      error = 'An interrupted save needs recovery. Export recovery data in Settings before importing a backup.'
    }
  } catch (cause) {
    error = cause instanceof DOMException && cause.name === 'SecurityError'
      ? 'Browser storage is blocked. No stored data has been changed. Enable storage for this site, then reload.'
      : 'Saved data could not be read. It has been preserved. Export recovery data in Settings before importing a backup.'
  }

  return {
    get state() { return state },
    get error() { return error ?? writer.message },
    block(message: string) { error = message },
    changed(): boolean {
      try {
        const current = read()
        return current.state !== expected.state || current.photos !== expected.photos || !!localStorage.getItem(JOURNAL_KEY)
      } catch { return true }
    },
    commit(next: AppStateV2, photos?: Record<string, string>, replace = false): boolean {
      if (!writer.canWrite || (error && !replace)) return false
      let before: RawSnapshot
      let journaled = false
      try {
        before = read()
        const priorJournal = localStorage.getItem(JOURNAL_KEY)
        if (!replace && (before.state !== expected.state || before.photos !== expected.photos || localStorage.getItem(JOURNAL_KEY))) {
          error = 'Progress changed in another tab. Reload this tab before making changes.'
          return false
        }
        const after = { state: JSON.stringify({ state: next, version: 2 }),
          photos: photos === undefined ? before.photos : JSON.stringify(photos) }
        // Two-key changes need a durable pre-save snapshot. Startup never
        // automatically rolls it back: the owner can export and restore it.
        if (after.photos !== before.photos) {
          // Keep an earlier interrupted transaction's recovery source intact
          // until an explicit replacement succeeds, including across crashes.
          if (!priorJournal) {
            localStorage.setItem(JOURNAL_KEY, JSON.stringify(before))
            journaled = true
          }
        }
        try {
          if (after.photos !== before.photos) put(PHOTO_KEY, after.photos)
          if (after.state !== before.state) put(STATE_KEY, after.state)
          if (journaled || replace) localStorage.removeItem(JOURNAL_KEY)
        } catch (cause) {
          // A failed setItem leaves that key unchanged. Restore only keys that
          // did change; preserve the journal if rollback itself is unavailable.
          if (localStorage.getItem(STATE_KEY) !== before.state) put(STATE_KEY, before.state)
          if (localStorage.getItem(PHOTO_KEY) !== before.photos) put(PHOTO_KEY, before.photos)
          if (journaled) localStorage.removeItem(JOURNAL_KEY)
          throw cause
        }
        expected = after
        state = next
        error = null
        return true
      } catch {
        error = 'Changes were not saved. Storage may be full or unavailable. Export recovery data in Settings, then reload or restore a backup.'
        return false
      }
    },
    recoveryBlob(): Blob {
      const raw = read()
      const pending = localStorage.getItem(JOURNAL_KEY)
      const legacy = localStorage.getItem(LEGACY_KEY)
      const legacyArchive = localStorage.getItem(LEGACY_KEY + '.migrated')
      // A failed first migration can be retried through the normal import UI.
      if (raw.state === null && legacy) {
        try {
          if (parseBackup(legacy).kind === 'v1') return new Blob([legacy], { type: 'application/json' })
        } catch { /* preserve malformed legacy bytes in the raw bundle below */ }
      }
      if (pending) {
        try {
          const previous = JSON.parse(pending) as RawSnapshot
          // An interrupted first migration has no prior v2 state. Its source
          // is the legacy backup, not an empty challenge-app backup.
          if (previous.state === null && legacy && parseBackup(legacy).kind === 'v1') {
            return new Blob([legacy], { type: 'application/json' })
          }
          return new Blob([JSON.stringify(buildBackup(decode(previous), JSON.parse(previous.photos ?? '{}')), null, 2)], { type: 'application/json' })
        } catch { /* retain every original byte in a raw recovery bundle */ }
      }
      if (!pending && raw.state !== null) {
        try {
          return new Blob([JSON.stringify(buildBackup(decode(raw), JSON.parse(raw.photos ?? '{}')), null, 2)], { type: 'application/json' })
        } catch { /* unreadable snapshots still require an exact raw export */ }
      }
      return new Blob([JSON.stringify({ format: 'challenge-app-recovery', ...raw, pending, legacy, legacyArchive }, null, 2)], { type: 'application/json' })
    },
  }
}
