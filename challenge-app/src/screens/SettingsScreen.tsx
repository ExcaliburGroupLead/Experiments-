import { useAppStore } from '../store/useAppStore'
import { defById } from '../lib/challenges'
import { prettyDate, todayKey } from '../lib/dates'

export function SettingsScreen() {
  const storageAccess = useAppStore((s) => s.storageAccess)
  const storageError = useAppStore((s) => s.storageError)
  const exportRecoveryBlob = useAppStore((s) => s.exportRecoveryBlob)
  const instances = useAppStore((s) => s.instances)
  const importBackupText = useAppStore((s) => s.importBackupText)
  const exportBackupBlob = useAppStore((s) => s.exportBackupBlob)
  const deleteInstance = useAppStore((s) => s.deleteInstance)
  const eraseAll = useAppStore((s) => s.eraseAll)
  const showToast = useAppStore((s) => s.showToast)

  const exportBackup = () => {
    const a = document.createElement('a')
    try {
      a.href = URL.createObjectURL(storageError ? exportRecoveryBlob() : exportBackupBlob())
    } catch {
      showToast('Browser storage cannot be read. Your stored data has not been erased.')
      return
    }
    a.download = `challenge-${storageError ? 'recovery' : 'backup'}-${todayKey()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }

  const onImportFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      const res = importBackupText(String(reader.result), (msg) => confirm(msg))
      showToast(res.msg)
    }
    reader.readAsText(file)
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
        {storageError && <p className="mt-2 text-sm">Recovery export preserves unreadable data, or exports the pre-save backup for an interrupted save. Keep that file before importing a known-good backup. No automatic erase or reset is performed.</p>}
        <div className="mt-3 flex gap-2">
          <button
            onClick={exportBackup}
            disabled={storageAccess === 'opening' || storageAccess === 'readonly'}
            className="glass-inset flex-1 rounded-xl px-4 py-3 text-sm font-semibold"
            data-testid="export-btn"
          >
            ⬇︎ {storageError ? 'Export recovery data' : 'Export backup'}
          </button>
          <label className="glass-inset flex-1 cursor-pointer rounded-xl px-4 py-3 text-center text-sm font-semibold">
            ⬆︎ Import backup
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              data-testid="import-input"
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
              return (
                <li key={inst.id} className="glass-inset flex items-center gap-3 p-3">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">
                      {def.name}
                      {inst.archived && <span className="ml-2 text-xs text-mute">(archived)</span>}
                    </span>
                    <span className="text-xs text-mute">Started {prettyDate(inst.startDate)}</span>
                  </span>
                  <button
                    className="rounded-lg border border-bad/40 px-2.5 py-1.5 text-xs font-semibold text-bad"
                    onClick={() => {
                      if (confirm(`Delete this ${def.name} run and its photos for good?`))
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

      <section className="glass border-bad/25 p-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-bad/80">Danger zone</h2>
        <button
          className="mt-3 w-full rounded-xl border border-bad/40 px-4 py-3 text-sm font-bold text-bad"
          data-testid="erase-btn"
          onClick={() => {
            if (confirm('Erase EVERYTHING — challenges, goals, photos?') && confirm('Last chance. Really erase it all?')) {
              if (eraseAll()) showToast('Fresh slate. Day 1 awaits.')
            }
          }}
        >
          Erase everything
        </button>
      </section>

      <p className="pb-2 text-center text-xs text-mute">
        Challenge Tracker · an Experiments build · made with Claude
      </p>
    </div>
  )
}
