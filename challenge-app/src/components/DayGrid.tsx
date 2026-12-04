import type { ChallengeDef } from '../lib/challenges'
import type { ChallengeInstance } from '../lib/types'
import { keyForDayNum, prettyDate } from '../lib/dates'
import { dayNum, isDayComplete } from '../lib/logic'

interface Props {
  def: ChallengeDef
  inst: ChallengeInstance
  today: string
}

export function DayGrid({ def, inst, today }: Props) {
  const dn = dayNum(inst, today)
  const cells = []
  for (let n = 1; n <= def.durationDays; n++) {
    const key = keyForDayNum(inst.startDate, n)
    const complete = isDayComplete(def, inst.days[key])
    // Archives have no stored archive date: describe records, never elapsed time.
    const state = inst.archived
      ? complete ? 'complete' : inst.days[key] !== undefined ? 'recorded' : 'unrecorded'
      : n === dn ? (complete ? 'today complete' : 'today') : complete ? 'complete' : n < dn ? 'missed' : 'future'
    const status = state === 'recorded' ? 'Recorded incomplete' : state === 'unrecorded' ? 'No check-in'
      : state === 'today complete' ? 'Today, complete' : state === 'today' ? 'Today'
        : state === 'complete' ? 'Complete' : state === 'missed' ? 'Missed' : 'Future'
    const label = `Day ${n} — ${prettyDate(key, { month: 'short', day: 'numeric', year: 'numeric' })} — ${status}`
    cells.push({ n, key, state, label })
  }

  return (
    <div>
      <div
        role="list"
        aria-label={inst.archived ? "Archived daily check-ins" : "Daily check-ins"}
        className="grid gap-1.5"
        style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}
        data-testid={`daygrid-${def.id}`}
      >
        {cells.map((c) => (
          <div
            key={c.n}
            role="listitem"
            title={c.label}
            data-day={c.n}
            data-state={c.state}
            className="aspect-square rounded-[5px]"
            style={{
              background: c.state.includes('complete')
                ? 'linear-gradient(135deg, var(--acc-from), var(--acc-to))'
                : c.state === 'recorded'
                  ? 'rgba(255,255,255,0.3)'
                : c.state === 'missed'
                  ? 'color-mix(in srgb, var(--color-bad) 45%, transparent)'
                  : 'rgba(255,255,255,0.055)',
              boxShadow: c.state.includes('today') ? '0 0 0 2px var(--acc-from)' : undefined,
            }}
          >
            <span className="sr-only">{c.label}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-mute">
        <span className="flex items-center gap-1.5">
          <i
            className="inline-block h-2.5 w-2.5 rounded-[3px]"
            style={{ background: 'linear-gradient(135deg, var(--acc-from), var(--acc-to))' }}
          />
          Complete
        </span>
        <span className="flex items-center gap-1.5">
          <i className={`inline-block h-2.5 w-2.5 rounded-[3px] ${inst.archived ? 'bg-white/30' : 'bg-bad/50'}`} />
          {inst.archived ? 'Recorded incomplete' : 'Missed'}
        </span>
        <span className="flex items-center gap-1.5">
          <i
            className="inline-block h-2.5 w-2.5 rounded-[3px] bg-white/5"
            style={{ boxShadow: inst.archived ? undefined : '0 0 0 2px var(--acc-from)' }}
          />
          {inst.archived ? 'No check-in' : 'Today'}
        </span>
      </div>
    </div>
  )
}
