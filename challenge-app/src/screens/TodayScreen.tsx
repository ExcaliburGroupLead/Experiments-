import { useState, useRef, type CSSProperties } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { activeInstances, useAppStore } from '../store/useAppStore'
import { defById, GOALS_ACCENT } from '../lib/challenges'
import type { Goal } from '../lib/types'
import { prettyDate } from '../lib/dates'
import { goalStreak, isDayComplete, isFinished, tasksSatisfiedCount } from '../lib/logic'
import { ChallengeSection } from '../components/ChallengeSection'
import { CheckTile, itemVariants, listVariants } from '../components/TaskRow'
import { GoalSheet } from '../components/GoalSheet'
import { CountUp } from '../components/CountUp'

const goalsAccent = { '--acc-from': GOALS_ACCENT.from, '--acc-to': GOALS_ACCENT.to } as CSSProperties

function GoalRow({ goal, today, onEdit }: { goal: Goal; today: string; onEdit: () => void }) {
  const toggleGoal = useAppStore((s) => s.toggleGoal)
  const checked = !!goal.days[today]
  return (
    <motion.li
      layout
      variants={itemVariants}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
      data-testid={`goal-row-${goal.id}`}
    >
      <div className={'glass-inset flex w-full flex-wrap items-center gap-3 p-3 transition-colors duration-300' + (checked ? ' bg-white/[.055]' : '')}>
        <motion.button
          whileTap={{ scale: 0.985 }}
          onClick={() => toggleGoal(goal.id, today)}
          className="flex min-w-0 flex-1 basis-[12rem] items-center gap-3 text-left"
          data-testid={`goal-toggle-${goal.id}`}
          aria-pressed={checked}
        >
          <CheckTile done={checked} />
          <span className="min-w-0 flex-1">
            <span className="block [overflow-wrap:anywhere] text-[15px] font-semibold">{goal.emoji} {goal.name}</span>
          </span>
          <span className="shrink-0 text-xs font-semibold text-mute" data-testid={`goal-streak-${goal.id}`}>
            🔥 {goalStreak(goal, today)}
          </span>
        </motion.button>
        <button
          type="button"
          onClick={onEdit}
          className="h-11 w-11 shrink-0 rounded-lg border border-white/10 text-xs text-mute"
          aria-label={`Edit ${goal.name}`}
        >✎</button>
      </div>
    </motion.li>
  )
}

export function TodayScreen() {
  const instances = useAppStore((s) => s.instances)
  const goals = useAppStore((s) => s.goals)
  const today = useAppStore((s) => s.today)
  const navigate = useAppStore((s) => s.navigate)

  const addGoalButton = useRef<HTMLButtonElement>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)

  const active = activeInstances(instances)
  const activeGoals = goals.filter((g) => !g.archived && g.createdDate <= today)

  let left = 0
  for (const inst of active) {
    const def = defById(inst.defId)
    if (!def || isFinished(def, inst, today) || inst.startDate > today) continue
    const rec = inst.days[today]
    if (!isDayComplete(def, rec)) left += def.tasks.length - tasksSatisfiedCount(def, rec)
  }
  left += activeGoals.filter((g) => !g.days[today]).length

  const empty = active.length === 0 && activeGoals.length === 0

  return (
    <div className="grid gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3 px-1 pt-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-mute">Today</p>
          <h1 className="display mt-1 text-3xl uppercase leading-none">{prettyDate(today, { weekday: 'long' })}</h1>
          <p className="mt-1 text-sm text-mute">{prettyDate(today, { month: 'long', day: 'numeric' })}</p>
        </div>
        <div className="glass-inset px-3 py-2 text-right" data-testid="tasks-left">
          {left === 0 && !empty ? (
            <span className="text-sm font-bold text-good">All done ⚡</span>
          ) : (
            <>
              <span className="display block text-2xl leading-none">
                <CountUp value={left} />
              </span>
              <span className="text-[11px] font-semibold text-mute">left today</span>
            </>
          )}
        </div>
      </header>

      {empty ? (
        <div className="glass p-6 text-center" data-testid="empty-hero" style={goalsAccent}>
          <p className="display text-4xl uppercase leading-tight">
            Pick your <span className="accent-text">first challenge</span>
          </p>
          <p className="mx-auto mt-2 max-w-[26ch] text-sm text-mute">
            Choose 75 Hard or 75 Soft, or add a daily goal below. Check in here each day. Export backups from Settings to keep a separate copy.
          </p>
          <button
            className="accent-chip mt-5 rounded-xl px-5 py-3 text-sm font-bold"
            onClick={() => navigate({ tab: 'explore' })}
            data-testid="go-explore"
          >
            Explore challenges
          </button>
        </div>
      ) : (
        <motion.div className="grid gap-4" variants={listVariants} initial="hidden" animate="show">
          {active.map((inst) => {
            const def = defById(inst.defId)
            return def ? (
              <motion.div key={inst.id} variants={itemVariants}>
                <ChallengeSection def={def} inst={inst} today={today} />
              </motion.div>
            ) : null
          })}
        </motion.div>
      )}

      <section className="glass p-4" style={goalsAccent} data-testid="goals-section">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold tracking-tight">My goals</h2>
          <button
            className="accent-chip rounded-lg px-3 py-1.5 text-xs font-bold"
            onClick={() => {
              setEditing(null)
              setSheetOpen(true)
            }}
            ref={addGoalButton}
            data-testid="add-goal-btn"
          >
            + Add
          </button>
        </div>
        {activeGoals.length === 0 ? (
          <p className="mt-3 text-sm text-mute">
            Track anything daily — meditation, no soda, cold showers. Streaks included.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            <AnimatePresence initial={false}>
              {activeGoals.map((g) => (
                <GoalRow
                  key={g.id}
                  goal={g}
                  today={today}
                  onEdit={() => {
                    setEditing(g)
                    setSheetOpen(true)
                  }}
                />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>

      <GoalSheet deleteFocusRef={addGoalButton} open={sheetOpen} editing={editing} onClose={() => setSheetOpen(false)} />
    </div>
  )
}
