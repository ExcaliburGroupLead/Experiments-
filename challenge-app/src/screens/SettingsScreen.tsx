import { runLabel } from '../lib/runLabels'
import { useEffect, useRef } from 'react'
import { useAppStore } from '../store/useAppStore'
import { defById } from '../lib/challenges'
import { todayKey } from '../lib/dates'

export function SettingsScreen() {
  const navigate = useAppStore((s) => s.navigate)
  const storageAccess = useAppStore((s) => s.storageAccess)
  const storageError = useAppStore((s) => s.storageError)
  const exportRecoveryBlob = useAppStore((s) => s.exportRecoveryBlob)
  const today = useAppStore((s) => s.today)
  const instances = useAppStore((s) => s.instances)
  const importBackupText = useAppStore((s) => s.importBackupText)
  const exportBackupBlob = useAppStore((s) => s.exportBackupBlob)
  const deleteInstance = useAppStore((s) => s.deleteInstance)
  const eraseAll = useAppStore((s) => s.eraseAll)
  const showToast = useAppStore((s) => s.showToast)

  const storageRecovery = useAppStore((s) => s.storageRecovery)
  const exportBackup = async () => {
    const a = document.createElement('a')
    try {
      a.href = URL.createObjectURL(await (storageError ? exportRecoveryBlob() : exportBackupBlob()))
    } catch {
      showToast('Active data could not be exported. Close other tabs and reload with a compatible app version. Do not clear site data.')
      return
    }
    a.download = `challenge-${storageRecovery === 'partial' ? 'partial-recovery' : storageError ? 'recovery' : 'backup'}-${todayKey()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }

  const pendingImport = useRef<FileReader | null>(null)
  const importSelection = useRef(0)
  useEffect(() => {
    const invalidate = () => {
      importSelection.current++
      const pending = pendingImport.current
      pendingImport.current = null
      pending?.abort()
    }
    // Subscribe to route transitions, including leave/return before a render.
    const unsubscribe = useAppStore.subscribe((state) => {
      if (state.route.tab !== 'settings') invalidate()
    })
    return () => { unsubscribe(); invalidate() }
  }, [])
  const onImportFile = (file: File) => {
    const selection = ++importSelection.current
    const isCurrent = () => importSelection.current === selection && useAppStore.getState().route.tab === 'settings'
    const previous = pendingImport.current
    pendingImport.current = null
    previous?.abort()
    const reader = new FileReader()
    pendingImport.current = reader
    reader.onload = async () => {
      if (pendingImport.current !== reader) return
      pendingImport.current = null
      if (useAppStore.getState().route.tab !== 'settings') return
      const res = await importBackupText(String(reader.result), (msg) => isCurrent() && confirm(msg), isCurrent)
      // A current successful restore navigates away itself; announce only the
      // completion that was still current immediately before that navigation.
      if (res.announce || isCurrent()) showToast(res.msg)
    }
    const fail = () => {
      if (pendingImport.current !== reader) return
      pendingImport.current = null
      showToast('Could not read that backup file. Your progress was not changed.')
    }
    reader.onerror = fail
    try { reader.readAsText(file) } catch { fail() }
  }

  const all = Object.values(instances).sort((a, b) => (a.startDate < b.startDate ? 1 : -1))

  return (
    <div className="grid gap-4">
      <header className="px-1 pt-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-mute">Settings</p>
        <h1 className="display mt-1 text-3xl uppercase leading-none">Your data</h1>
      </header>

      <section className="glass p-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-mute">Backups</h2>
        <p className="mt-2 text-sm text-mute">
          Progress lives in this browser. Export a backup to move it to another laptop — old
          75&nbsp;Hard app backups import here too.
        </p>
        {storageError && <p className="mt-2 text-sm">{storageRecovery === 'unavailable' ? 'Active progress and photos could not be exported. Close other tabs and reload with a compatible app version. Do not clear site data.' : storageRecovery === 'partial' ? 'Only partial legacy remnants can be exported. Active progress and photos could not be exported and are not included. This is not a complete backup. Close other tabs and reload with a compatible app version; do not clear site data.' : 'Recovery exports only data successfully read: a valid snapshot or raw bytes requiring repair. Keep that file before importing a known-good backup. No automatic erase or reset is performed.'}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={exportBackup}
            disabled={storageAccess === 'opening' || storageAccess === 'readonly' || storageRecovery === 'unavailable'}
            className="glass-inset min-w-0 flex-1 basis-36 rounded-xl px-4 py-3 text-sm font-semibold"
            data-testid="export-btn"
          >
            ⬇︎ {storageRecovery === 'partial' ? 'Export partial legacy recovery' : storageError ? 'Export recovery data' : 'Export backup'}
          </button>
          <label className="file-control glass-inset min-w-0 flex-1 basis-36 cursor-pointer rounded-xl px-4 py-3 text-center text-sm font-semibold">
            ⬆︎ Import backup
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              data-testid="import-input"
              aria-label="Import backup"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) onImportFile(f)
                e.target.value = ''
              }}
            />
          </label>
        </div>
      </section>

      <section className="glass p-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-mute">Challenges</h2>
        {all.length === 0 ? (
          <p className="mt-2 text-sm text-mute">Nothing started yet.</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {all.map((inst) => {
              const def = defById(inst.defId)
              if (!def) return null
              const identity = runLabel(def, inst, today)
              return (
                <li key={inst.id} data-testid={`settings-run-${inst.id}`} className="glass-inset flex flex-wrap items-center gap-3 p-3">
                  <span data-testid="run-label" className="min-w-0 flex-1 basis-full [overflow-wrap:anywhere] text-sm font-semibold">{identity}</span>
                  <button className="rounded-lg border border-white/15 px-3 py-2 text-sm font-semibold"
                    aria-label={`View history — ${identity}`}
                    onClick={() => navigate({ tab: 'challenge', instanceId: inst.id })}>View history</button>
                  <button
                    className="rounded-lg border border-bad/40 px-2.5 py-1.5 text-xs font-semibold text-bad"
                    aria-label={`Delete — ${identity}`}
                    onClick={async () => {
                      if (confirm(`Delete ${identity} and its photos for good?`))
                        deleteInstance(inst.id)
                    }}
                  >
                    Delete
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="glass p-4" aria-labelledby="privacy-title">
        <h2 id="privacy-title" className="text-sm font-bold uppercase tracking-wide text-mute">Storage & privacy</h2>
        <div className="mt-2 grid gap-2 text-sm text-mute">
          <p>Challenges, goals and resized photos stay in this browser on this site. There are no accounts or cloud sync. The app does not upload your progress or photos; your host can receive ordinary page requests.</p>
          <p>Clearing site data, private browsing or browser storage limits can remove progress. Export regularly and before changing browser, device or site address. Backups include photos and are not encrypted: keep them private.</p>
          <p>Keep one editing tab open. To switch tabs, close the editing tab and reload the other. Import replaces current data after confirmation; export first to keep both copies.</p>
          <p>Daily tracking follows your device’s local date. A 75-day round ends at midnight after day 75. Archive keeps its history; restart clears that run’s log and photos.</p>
          <p>This is a tracking tool. Choose routines that fit your circumstances. Offline startup and installation as a mobile app are not provided.</p>
        </div>
      </section>

      <section className="glass border-bad/25 p-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-bad/80">Danger zone</h2>
        <button
          className="mt-3 w-full rounded-xl border border-bad/40 px-4 py-3 text-sm font-bold text-bad"
          data-testid="erase-btn"
          onClick={async () => {
            if (confirm('Erase EVERYTHING — challenges, goals, photos?') && confirm('Last chance. Really erase it all?')) {
              if (await eraseAll()) showToast('Fresh slate. Day 1 awaits.')
            }
          }}
        >
          Erase everything
        </button>
      </section>

      <p className="pb-2 text-center text-xs text-mute">
        Challenge Tracker · v{import.meta.env.VITE_APP_VERSION}
      </p>
    </div>
  )
}
