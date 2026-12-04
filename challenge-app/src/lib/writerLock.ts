export type StorageAccess = 'opening' | 'writer' | 'readonly' | 'unavailable'

/** Browser-owned, origin-scoped lease without expiry or lock stealing.
 * A secondary tab is read-only; closing the owner and reloading transfers access.
 * https://www.w3.org/TR/web-locks/#api-lockmanager-request */
export function createWriterLease(onChange: () => void) {
  let access: StorageAccess = 'opening'
  let closed = false
  let release: (() => void) | undefined
  const lease = {
    get access() { return access },
    get canWrite() { return access === 'writer' },
    get message(): string | null {
      if (access === 'writer') return null
      if (access === 'opening') return 'Opening local storage. Please wait before making changes.'
      if (access === 'readonly') return 'Another tab may be editing. This tab is read-only. Close the editing tab, then reload this tab to continue.'
      return 'Safe browser storage access is unavailable. This tab is read-only. Use a supported browser with storage enabled.'
    },
    release() {
      closed = true
      access = 'readonly'
      release?.()
      onChange()
    },
  }
  // Store construction must finish before notifying subscribers.
  queueMicrotask(() => {
    try {
      if (!navigator.locks) throw new Error('Web Locks unavailable')
      void navigator.locks.request('challenge-app:storage-writer:v2', { mode: 'exclusive', ifAvailable: true }, async (lock) => {
        if (closed) return
        if (!lock) {
          access = 'readonly'
          onChange()
          return
        }
        access = 'writer'
        const held = new Promise<void>((resolve) => { release = resolve })
        onChange()
        await held
      }).catch(() => {
        access = 'unavailable'
        onChange()
      })
    } catch {
      access = 'unavailable'
      onChange()
    }
  })
  // Navigation and BFCache entry must revoke write permission before release.
  // A restored BFCache document remains read-only until explicitly reloaded.
  window.addEventListener('pagehide', () => lease.release(), { once: true })
  return lease
}
