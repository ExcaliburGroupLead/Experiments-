import { RESTART_CONFIRMATION, runLabel } from '../lib/runLabels'
import { useEffect } from 'react'
import { useAppStore } from '../store/useAppStore'
import { defById } from '../lib/challenges'
import { challengeStreak, completedCount, dayNum } from '../lib/logic'
import { keyForDayNum } from '../lib/dates'
import { photosFor } from '../lib/photoStore'
import { ProgressRing } from '../components/ProgressRing'
import { CountUp } from '../components/CountUp'
import { DayGrid } from '../components/DayGrid'
import { accentStyle } from '../components/ChallengeSection'

export function ChallengeDetailScreen({ instanceId }: { instanceId: string }) {
  const inst = useAppStore((s) => s.instances[instanceId])
  const today = useAppStore((s) => s.today)
  const navigate = useAppStore((s) => s.navigate)
  const restartInstance = useAppStore((s) => s.restartInstance)
  const archiveInstance = useAppStore((s) => s.archiveInstance)

  const def = inst ? defById(inst.defId) : undefined

  useEffect(() => {
    if (!inst || !def) navigate({ tab: 'today' })
  }, [inst, def, navigate])
  if (!inst || !def) return null

  // Count the whole recorded round for archives, even when viewed on an earlier
  // device date. The round's last day is a range bound, not an archive timestamp.
  const done = completedCount(def, inst, inst.archived ? keyForDayNum(inst.startDate, def.durationDays) : today)
  const dn = Math.max(0, Math.min(dayNum(inst, today), def.durationDays))
  const photos = photosFor(inst.id)

  return (
    <div className="grid gap-4" style={accentStyle(def)}>
      <header className="flex items-center gap-3 px-1 pt-2">
        <button
          onClick={() => navigate({ tab: inst.archived ? 'settings' : 'today' })}
          className="glass-inset h-9 w-9 shrink-0 rounded-xl text-lg"
          data-testid="detail-back"
          aria-label="Back"
        >
          ‹
        </button>
        <div className="min-w-0 flex-1 break-words">
          <h1 className="display text-2xl uppercase leading-none">{def.name}</h1>
          <p data-testid="detail-run-label" className="mt-0.5 [overflow-wrap:anywhere] text-xs text-mute">{runLabel(def, inst, today)}</p>
        </div>
      </header>

      <section className="glass grid place-items-center gap-4 p-6">
        <ProgressRing progress={done / def.durationDays} size={168} stroke={12} glow testid="detail-ring">
          <span className="text-center">
            <span className="display block text-5xl leading-none">
              <CountUp value={done} />
            </span>
            <span className="text-xs font-semibold text-mute">of {def.durationDays} days</span>
          </span>
        </ProgressRing>
        {inst.archived && <p className="text-xs font-semibold text-mute">Recorded completed days</p>}
        <div className="flex w-full justify-around text-center">
          {!inst.archived && (
            <>
              <div>
                <p className="display text-xl leading-none">{dn}</p>
                <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-mute">Day</p>
              </div>
              <div>
                <p className="display text-xl leading-none">🔥 {challengeStreak(def, inst, today)}</p>
                <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-mute">Streak</p>
              </div>
            </>
          )}
          <div>
            <p className="display text-xl leading-none">{Math.round((done / def.durationDays) * 100)}%</p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-mute">Complete</p>
          </div>
        </div>
      </section>

      <section className="glass p-4">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-mute">The {def.durationDays}</h2>
        <DayGrid def={def} inst={inst} today={today} />
      </section>

      {photos.length > 0 && (
        <section className="glass p-4" data-testid="photo-strip">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-mute">Progress photos</h2>
          <div className="strip flex gap-2.5 overflow-x-auto pb-1">
            {photos.map((p) => (
              <figure key={p.dateKey} className="shrink-0 text-center">
                <img
                  src={p.dataUrl}
                  alt={`Progress ${p.dateKey}`}
                  className="h-20 w-20 rounded-xl border border-white/10 object-cover"
                />
                <figcaption className="mt-1 text-[10px] text-mute">
                  Day {dayNum(inst, p.dateKey)}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {inst.archived ? (
        <p className="glass p-4 text-sm text-mute">Archived run · history and photos are kept here. Start another challenge from Explore.</p>
      ) : <div className="flex flex-wrap gap-2 px-1">
        <button
          className="glass-inset min-w-0 flex-1 basis-32 rounded-xl px-4 py-3 text-sm font-semibold"
          data-testid="detail-restart"
          onClick={() => {
            if (confirm(RESTART_CONFIRMATION))
              restartInstance(inst.id)
          }}
        >
          Restart
        </button>
        <button
          className="glass-inset min-w-0 flex-1 basis-32 rounded-xl px-4 py-3 text-sm font-semibold text-mute"
          data-testid="detail-archive"
          onClick={() => {
            if (confirm(`Archive ${def.name}? It leaves Today but its history is kept.`))
              archiveInstance(inst.id)
          }}
        >
          Archive
        </button>
      </div>}
    </div>
  )
}
