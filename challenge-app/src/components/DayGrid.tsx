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
    const state =
      n === dn ? (complete ? 'today complete' : 'today') : complete ? 'complete' : n < dn ? 'missed' : 'future'
    cells.push({ n, key, state })
  }

  return (
    <div>
      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}
        data-testid={`daygrid-${def.id}`}
      >
        {cells.map((c) => (
          <div
            key={c.n}
            title={`Day ${c.n} — ${prettyDate(c.key, { month: 'short', day: 'numeric' })}`}
            data-day={c.n}
            data-state={c.state}
            className="aspect-square rounded-[5px]"
            style={{
              background: c.state.includes('complete')
                ? 'linear-gradient(135deg, var(--acc-from), var(--acc-to))'
                : c.state === 'missed'
                  ? 'color-mix(in srgb, var(--color-bad) 45%, transparent)'
                  : 'rgba(255,255,255,0.055)',
              boxShadow: c.state.includes('today') ? '0 0 0 2px var(--acc-from)' : undefined,
            }}
          />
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
          <i className="inline-block h-2.5 w-2.5 rounded-[3px] bg-bad/50" />
          Missed
        </span>
        <span className="flex items-center gap-1.5">
          <i
            className="inline-block h-2.5 w-2.5 rounded-[3px] bg-white/5"
            style={{ boxShadow: '0 0 0 2px var(--acc-from)' }}
          />
          Today
        </span>
      </div>
    </div>
  )
}
