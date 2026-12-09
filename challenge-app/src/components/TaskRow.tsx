import { useRef } from 'react'
import { motion } from 'framer-motion'
import type { ChallengeDef, TaskDef } from '../lib/challenges'
import { formatAmount } from '../lib/challenges'
import type { ChallengeInstance, TaskState } from '../lib/types'
import { isTaskSatisfied, restUsedInWeek } from '../lib/logic'
import { useAppStore } from '../store/useAppStore'

export const listVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045 } },
}
export const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 320, damping: 26 } },
} as const

export function CheckTile({ done }: { done: boolean }) {
  return (
    <motion.span
      className={
        'grid h-7 w-7 shrink-0 place-items-center rounded-lg border ' +
        (done ? 'accent-chip border-transparent' : 'border-white/25 bg-white/5')
      }
      initial={false}
      animate={done ? { scale: [0.7, 1.12, 1] } : { scale: 1 }}
      transition={{ duration: 0.3 }}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4">
        <motion.path
          d="M5 13l4 4 10-10"
          fill="none"
          stroke="#08090d"
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
          transition={{ duration: 0.25, delay: done ? 0.06 : 0 }}
        />
      </svg>
    </motion.span>
  )
}

function Labels({ task }: { task: TaskDef }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block text-[15px] font-semibold leading-snug">
        {task.emoji} {task.label}
      </span>
      {task.sub && <span className="mt-0.5 block text-xs text-mute">{task.sub}</span>}
    </span>
  )
}

interface Props {
  def: ChallengeDef
  inst: ChallengeInstance
  task: TaskDef
  today: string
}

export function TaskRow({ def, inst, task, today }: Props) {
  const toggleTask = useAppStore((s) => s.toggleTask)
  const bumpCounter = useAppStore((s) => s.bumpCounter)
  const toggleRest = useAppStore((s) => s.toggleRest)
  const attachPhoto = useAppStore((s) => s.attachPhoto)
  const photoChooserDay = useRef<string | null>(null)

  const ts: TaskState | undefined = inst.days[today]?.[task.id]
  const sat = isTaskSatisfied(def, task, ts)
  const rowTestId = `task-${def.id}-${task.id}`
  const rowClass =
    'glass-inset flex w-full flex-wrap items-center gap-3 p-3 text-left transition-colors duration-300' +
    (sat ? ' bg-white/[.055]' : '')

  if (task.type === 'counter') {
    const count = ts?.count ?? 0
    return (
      <motion.li
        variants={itemVariants}
        className={
          'glass-inset flex w-full flex-col gap-2.5 p-3 transition-colors duration-300' +
          (sat ? ' bg-white/[.055]' : '')
        }
        data-testid={rowTestId}
      >
        <div className="flex flex-wrap items-center gap-3">
          <CheckTile done={sat} />
          <Labels task={task} />
          <span
            className="shrink-0 text-xs font-semibold tabular-nums text-mute"
            data-testid={`counter-amount-${def.id}-${task.id}`}
          >
            {formatAmount(count, task.step)} / {task.target} {task.unit}
          </span>
        </div>
        <div className="flex items-center gap-2.5 pl-10">
          <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
            <motion.span
              className="block h-full rounded-full"
              style={{ background: 'linear-gradient(90deg, var(--acc-from), var(--acc-to))' }}
              initial={false}
              animate={{ width: `${Math.min(100, (count / task.target) * 100)}%` }}
              transition={{ type: 'spring', stiffness: 200, damping: 26 }}
            />
          </span>
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={() => bumpCounter(inst.id, task.id, -1, today)}
            className="h-[44px] w-[44px] shrink-0 rounded-xl border border-white/10 bg-white/5 text-lg font-bold"
            data-testid={`counter-minus-${def.id}-${task.id}`}
            aria-label={`Decrease ${task.label} for ${def.name}`}
          >
            −
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={() => bumpCounter(inst.id, task.id, 1, today)}
            className="h-[44px] w-[44px] shrink-0 rounded-xl border border-white/10 bg-white/5 text-lg font-bold"
            data-testid={`counter-plus-${def.id}-${task.id}`}
            aria-label={`Increase ${task.label} for ${def.name}`}
          >
            +
          </motion.button>
        </div>
      </motion.li>
    )
  }

  if (task.type === 'photo') {
    const inputId = `photo-input-${def.id}-${inst.id}`
    return (
      <motion.li variants={itemVariants} className={rowClass} data-testid={rowTestId}>
        <button
          className="flex min-w-0 flex-1 basis-[10rem] items-center gap-3 text-left"
          onClick={() => toggleTask(inst.id, task.id, today)}
          aria-pressed={sat}
          data-testid={`${rowTestId}-toggle`}
        >
          <CheckTile done={sat} />
          <Labels task={task} />
        </button>
        <label
          htmlFor={inputId}
          className="file-control shrink-0 cursor-pointer rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold"
        >
          📷 Add
          <input
            id={inputId}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            data-testid={`photo-input-${def.id}`}
            aria-label={`Add progress photo for ${def.name}`}
            onClick={() => { photoChooserDay.current = today }}
            onChange={(e) => {
              const f = e.target.files?.[0]
              // The page may roll over while the native chooser remains open.
              const selectedDay = photoChooserDay.current ?? today
              photoChooserDay.current = null
              if (f) void attachPhoto(inst.id, task.id, f, selectedDay)
              e.target.value = ''
            }}
          />
        </label>
      </motion.li>
    )
  }

  // boolean (possibly the recovery task)
  const isRecovery = def.recovery?.taskId === task.id
  const usedOn = isRecovery ? restUsedInWeek(inst, task.id, today) : null
  const restBlocked = !!usedOn && usedOn !== today

  return (
    <motion.li variants={itemVariants}>
      <div className={rowClass}>
        <motion.button
          whileTap={{ scale: 0.985 }}
          onClick={() => toggleTask(inst.id, task.id, today)}
          className="flex min-w-0 flex-1 basis-[10rem] items-center gap-3 text-left"
          data-testid={rowTestId}
          aria-pressed={sat}
        >
          <CheckTile done={sat} />
          <Labels task={task} />
        </motion.button>
        {isRecovery && !ts?.done && (
          <button
            type="button"
            data-testid={`rest-${def.id}`}
            aria-pressed={!!ts?.rest}
            aria-disabled={restBlocked && !ts?.rest}
            onClick={() => toggleRest(inst.id, task.id, today)}
            className={
              'min-h-11 shrink-0 rounded-xl px-3 py-2 text-xs font-semibold ' +
              (ts?.rest
                ? 'accent-chip'
                : restBlocked
                  ? 'border border-white/10 text-mute opacity-45'
                  : 'border border-white/15 bg-white/5')
            }
          >
            {ts?.rest ? '😴 Resting' : restBlocked ? 'Rest used' : 'Rest day'}
          </button>
        )}
      </div>
    </motion.li>
  )
}
