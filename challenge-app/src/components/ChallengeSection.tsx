import { useEffect, type CSSProperties } from 'react'
import { motion } from 'framer-motion'
import type { ChallengeDef } from '../lib/challenges'
import type { ChallengeInstance } from '../lib/types'
import {
  challengeStreak,
  completedCount,
  dayNum,
  firstFailDay,
  isDayComplete,
  isFinished,
  tasksSatisfiedCount,
} from '../lib/logic'
import { useAppStore } from '../store/useAppStore'
import { ProgressRing } from './ProgressRing'
import { TaskRow, listVariants } from './TaskRow'
import { Confetti } from './Confetti'

export function accentStyle(def: ChallengeDef): CSSProperties {
  return { '--acc-from': def.accent.from, '--acc-to': def.accent.to } as CSSProperties
}

interface Props {
  def: ChallengeDef
  inst: ChallengeInstance
  today: string
}

export function ChallengeSection({ def, inst, today }: Props) {
  const navigate = useAppStore((s) => s.navigate)
  const enableSoftMode = useAppStore((s) => s.enableSoftMode)
  const restartInstance = useAppStore((s) => s.restartInstance)
  const archiveInstance = useAppStore((s) => s.archiveInstance)
  const celebrating = useAppStore((s) => s.celebrating)
  const clearCelebrating = useAppStore((s) => s.clearCelebrating)

  const dn = Math.max(0, Math.min(dayNum(inst, today), def.durationDays))
  const rec = inst.days[today]
  const dayDone = isDayComplete(def, rec)
  const finished = isFinished(def, inst, today)
  const done = completedCount(def, inst, today)
  const won = finished && done === def.durationDays
  const missed = firstFailDay(def, inst, today)
  const showFail = !finished && missed !== null && def.failMode === 'reset' && !inst.softMode

  const isCelebrating = celebrating === inst.id
  useEffect(() => {
    if (!isCelebrating) return
    const t = setTimeout(clearCelebrating, 1400)
    return () => clearTimeout(t)
  }, [isCelebrating, clearCelebrating])

  return (
    <section
      className="glass relative overflow-hidden p-4"
      style={accentStyle(def)}
      data-testid={`section-${def.id}`}
    >
      {isCelebrating && <Confetti colors={[def.accent.from, def.accent.to, '#ffffff']} />}

      <button
        className="flex w-full flex-wrap items-center gap-3 text-left"
        onClick={() => navigate({ tab: 'challenge', instanceId: inst.id })}
        data-testid={`open-detail-${def.id}`}
      >
        <div className="min-w-0 flex-1 basis-[10rem]">
          <div className="flex items-center gap-2">
            <h2 className="break-words text-base font-bold tracking-tight">{def.name}</h2>
            {inst.softMode && def.failMode === 'reset' && (
              <span className="rounded-md border border-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-mute">
                soft mode
              </span>
            )}
          </div>
          <div className="display mt-0.5 text-2xl uppercase leading-none">
            <span data-testid={`day-pill-${def.id}`}>
              DAY <span className="accent-text">{dn}</span>
              <span className="text-mute"> / {def.durationDays}</span>
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-mute">
          🔥 {challengeStreak(def, inst, today)}
        </div>
        <ProgressRing
          progress={finished ? done / def.durationDays : tasksSatisfiedCount(def, rec) / def.tasks.length}
          size={46}
          stroke={5}
          glow={dayDone}
          testid={`today-ring-${def.id}`}
        >
          <span className="text-[10px] font-bold tabular-nums">
            {finished ? `${done}/${def.durationDays}` : `${tasksSatisfiedCount(def, rec)}/${def.tasks.length}`}
          </span>
        </ProgressRing>
        <span className="text-mute">›</span>
      </button>

      {showFail && (
        <motion.div
          className="mt-3 rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, x: [0, -7, 7, -4, 4, 0] }}
          transition={{ duration: 0.45 }}
          data-testid={`fail-banner-${def.id}`}
        >
          <p className="font-bold">Day {missed} was incomplete.</p>
          <p className="mt-0.5 text-mute">
            Strict mode requires a restart after an incomplete day. Soft mode lets you continue this run.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              className="accent-chip rounded-lg px-3 py-1.5 text-xs font-bold"
              data-testid={`restart-btn-${def.id}`}
              onClick={() => {
                if (confirm('Restart at Day 1? Today becomes the new Day 1 and this log is cleared.'))
                  restartInstance(inst.id)
              }}
            >
              Restart at Day 1
            </button>
            <button
              className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold"
              data-testid={`soft-mode-btn-${def.id}`}
              onClick={() => enableSoftMode(inst.id)}
            >
              Keep going (soft mode)
            </button>
          </div>
        </motion.div>
      )}

      {finished ? (
        <div
          className={
            'mt-3 rounded-xl border p-4 text-sm ' +
            (won ? 'border-good/40 bg-good/10' : 'border-white/12 bg-white/5')
          }
          data-testid={`finished-card-${def.id}`}
        >
          <p className="display text-lg uppercase">
            {won ? '🏆 Challenge complete' : `Round over — ${done}/${def.durationDays}`}
          </p>
          <p className="mt-1 text-mute">
            {won
              ? `${def.durationDays} complete days. Your progress is saved.`
              : 'Your completed days are saved. Archive this run to keep its history.'}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              className="accent-chip rounded-lg px-3 py-1.5 text-xs font-bold"
              onClick={() => {
                if (confirm('Restart from Day 1 and clear this run’s log and photos? Archive instead to keep its history.')) restartInstance(inst.id)
              }}
            >
              Start a new round
            </button>
            <button
              className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold"
              onClick={() => archiveInstance(inst.id)}
            >
              Archive
            </button>
          </div>
        </div>
      ) : inst.startDate > today ? (
        <p className="mt-3 text-sm text-mute">This run starts on {inst.startDate}. Daily tracking opens then.</p>
      ) : (
        <>
          <motion.ul
            className="mt-3 grid gap-2"
            variants={listVariants}
            initial="hidden"
            animate="show"
          >
            {def.tasks.map((t) => (
              <TaskRow key={t.id} def={def} inst={inst} task={t} today={today} />
            ))}
          </motion.ul>
          {dayDone && (
            <motion.p
              className="display accent-text mt-3 text-center text-base uppercase"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              data-testid={`day-complete-${def.id}`}
            >
              🔥 Day {dn} complete — {dn === def.durationDays ? "your round finishes at local midnight" : "see you tomorrow"}
            </motion.p>
          )}
        </>
      )}
    </section>
  )
}
