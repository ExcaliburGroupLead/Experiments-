import { useEffect, useState, useRef, type RefObject } from 'react'
import type { Goal } from '../lib/types'
import { useAppStore } from '../store/useAppStore'
import { Sheet } from './Sheet'

const EMOJIS = ['🎯', '🧘', '💪', '📚', '💧', '🏃', '🥗', '😴', '🚭', '📵', '🧠', '☀️', '✍️', '🎸', '🚶', '🦷']

interface Props {
  open: boolean
  editing: Goal | null
  onClose: () => void
  deleteFocusRef: RefObject<HTMLElement | null>
}

export function GoalSheet({ open, editing, onClose, deleteFocusRef }: Props) {
  const storageError = useAppStore((s) => s.storageError)
  const addGoal = useAppStore((s) => s.addGoal)
  const updateGoal = useAppStore((s) => s.updateGoal)
  const deleteGoal = useAppStore((s) => s.deleteGoal)

  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const saving = useRef(false)
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState(EMOJIS[0])

  useEffect(() => {
    if (open) {
      restoreFocusRef.current = null
      setName(editing?.name ?? '')
      setEmoji(editing?.emoji ?? EMOJIS[0])
    }
  }, [open, editing])

  const save = async () => {
    if (!name.trim() || saving.current) return
    saving.current = true; setBusy(true)
    try {
      const saved = editing ? await updateGoal(editing.id, { name: name.trim(), emoji }) : await addGoal(name, emoji)
      if (saved) onClose()
    } finally { saving.current = false; setBusy(false) }
  }


  return (
    <Sheet open={open} onClose={onClose} title={editing ? 'Edit goal' : 'New goal'} testid="goal-sheet" restoreFocusRef={restoreFocusRef}>
      {storageError && <p role="alert" className="mb-3 text-sm text-bad">{storageError}</p>}
      <input
        aria-label="Goal name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            save()
          }
        }}
        placeholder="e.g. Meditate 10 minutes"
        maxLength={48}
        className="w-full rounded-xl border border-white/12 bg-white/5 px-4 py-3 text-[15px] font-medium outline-none placeholder:text-mute focus:border-white/30"
        data-testid="goal-name-input"
      />
      <div className="mt-4 grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(2.5rem, 1fr))' }}>
        {EMOJIS.map((e) => (
          <button
            key={e}
            aria-pressed={emoji === e}
            aria-label={`Choose ${e} icon`}
            onClick={() => setEmoji(e)}
            className={
              'grid aspect-square place-items-center rounded-xl text-xl transition ' +
              (emoji === e ? 'accent-chip' : 'bg-white/5 hover:bg-white/10')
            }
            data-testid={`goal-emoji-${e}`}
          >
            {e}
          </button>
        ))}
      </div>
      <div className="mt-5 flex gap-2">
        <button
          onClick={save}
          disabled={!name.trim()}
          aria-disabled={busy}
          aria-busy={busy}
          className="accent-chip flex-1 rounded-xl px-4 py-3 text-sm font-bold disabled:opacity-40"
          data-testid="goal-save"
        >
          {editing ? 'Save changes' : 'Add goal'}
        </button>
        {editing && (
          <button
            onClick={async () => {
              if (confirm(`Delete "${editing.name}" and its history?`)) {
                if (await deleteGoal(editing.id)) {
                  // The opener may remain during its exit animation, then vanish.
                  restoreFocusRef.current = deleteFocusRef.current
                  onClose()
                }
              }
            }}
            className="rounded-xl border border-bad/40 px-4 py-3 text-sm font-semibold text-bad"
            data-testid="goal-delete"
          >
            Delete
          </button>
        )}
      </div>
    </Sheet>
  )
}
