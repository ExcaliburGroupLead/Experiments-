import { addDays, dayNumFor, mondayOf } from '../dates.ts'
import { dayOf, definition, fmt, fullDate, inHistory, label, range, within, type State } from '../model.ts'
import { isTaskSatisfied } from '../logic.ts'
import { eligible, key } from './activity.ts'

export const marks = {
  done: { label: 'Met', symbol: '✓', color: '#c1fa49' },
  partial: { label: 'Partial', symbol: '◐', color: '#ffb367' },
  missed: { label: 'Missed', symbol: '×', color: '#ff897d' },
  review: { label: 'Review', symbol: '?', color: '#dfabc6' },
  rest: { label: 'Rest', symbol: 'Ⅱ', color: '#80beff' },
  practice: { label: 'Practice', symbol: 'P', color: '#51dfb4' },
  open: { label: 'Due today', symbol: '○', color: '#c3c6cd' },
  flex: { label: 'Flexible', symbol: '·', color: '#656377' },
  off: { label: 'Off', symbol: '–', color: '#292b30' },
  unknown: { label: 'Unknown', symbol: '?', color: '#62666f' },
  future: { label: 'Upcoming', symbol: '›', color: '#42444b' },
} as const
export type Mark = keyof typeof marks
export type Visit = { day: string; mark: Mark; detail: string; practice?: boolean }
export type YearTrack = {
  id: string
  title: string
  group: string
  archived: boolean
  at: (day: string) => Visit
}

// Accept an empty planner from older records. A planned break only applies to
// a personal routine. It cannot waive a required task of a strict program.
export function yearTracks(s: State, now: string): YearTrack[] {
  const tracks: YearTrack[] = []
  const breaks = new Set(s.planner?.breaks.map((x) => x.habitId + ':' + x.day))
  function plain(day: string, mark: Mark): Visit {
    return { day, mark, detail: marks[mark].label }
  }
  function logged(day: string, mark: Mark, n: number, target: number, unit: string, practice = false): Visit {
    const amount = unit || target !== 1 ? ' · ' + fmt(n) + ' / ' + fmt(target) + (unit ? ' ' + unit : '') : ''
    const detail = marks[mark].label + amount
    if (!practice) return { day, mark, detail }
    return { day, mark: mark === 'done' ? 'practice' : mark, detail: 'Practice · ' + detail, practice: true }
  }
  for (const h of s.habits) {
    if (h.kind === 'total') continue
    tracks.push({
      id: 'habit:' + h.id,
      title: h.title,
      group: h.archived ? 'Archived habit' : 'Personal habit',
      archived: h.archived,
      at(day) {
        if (!within(day, h.start, h.end) || !h.weekdays.includes(dayOf(day))) return plain(day, 'off')
        const n = h.logs[day] ?? 0
        if (!n && breaks.has(h.id + ':' + day)) return plain(day, 'rest')
        if (day > now) return plain(day, h.archived ? 'off' : 'future')
        // Archived habits have no reliable stop date. Never fabricate failures.
        if (h.archived && h.logs[day] === undefined) return plain(day, 'unknown')
        return logged(
          day,
          n >= h.target ? 'done' : n > 0 ? 'partial' : day === now ? 'open' : 'missed',
          n,
          h.target,
          h.unit,
        )
      },
    })
  }
  for (const program of ['hard75', 'soft75'] as const) {
    const runs = s.runs.filter((r) => r.defId === program)
    if (!runs.length) continue
    const def = definition(runs[0])
    const archived = runs.every((r) => r.archived)
    for (const t of def.tasks) {
      tracks.push({
        id: program + ':' + t.id,
        title: t.label,
        group: def.name + (archived ? ' · Archived' : ''),
        archived,
        at(day) {
          const r = runs.find((run) => inHistory(run, day))
          if (!r) {
            if (
              day <= now &&
              runs.some(
                (x) =>
                  x.archived &&
                  !x.end &&
                  within(day, x.practice ?? x.startDate, addDays(x.startDate, def.durationDays - 1)),
              )
            )
              return plain(day, 'unknown')
            return plain(day, 'off')
          }
          if (day > now) return plain(day, 'future')
          const rec = r.days[day]?.[t.id]
          const done = isTaskSatisfied(def, t, rec)
          const count = t.type === 'counter'
          const n = count ? (rec?.count ?? 0) : Number(done)
          const practice = day < r.startDate
          const status: Mark =
            rec?.rest && def.recovery?.taskId === t.id
              ? 'rest'
              : done
                ? 'done'
                : n > 0
                  ? 'partial'
                  : practice
                    ? 'flex'
                    : day === now
                      ? 'open'
                      : def.failMode === 'reset' && !r.softMode && !r.archived
                        ? 'review'
                        : 'missed'
          return logged(day, status, n, count ? t.target : 1, count ? t.unit : '', practice)
        },
      })
    }
  }
  // Index allocations once. A single walk may be credited to several plans.
  if (s.challenges) {
    const b = s.challenges
    const amounts = new Map<string, number>()
    for (const e of b.activities) for (const t of e.tasks) amounts.set(key(t) + ':' + e.day, e.amount)
    const misses = new Set(b.misses.map((x) => key(x) + ':' + x.day))
    for (const a of b.attempts) {
      const stop = b.retired?.[a.id]
      for (const t of a.plan.tasks) {
        const slot = a.id + ':' + t.id + ':'
        const weekly = t.schedule.kind === 'quota'
        tracks.push({
          id: 'plan:' + a.id + ':' + t.id,
          title: t.title,
          group:
            a.plan.title +
            ' · ' +
            label(a.start, { month: 'short', day: 'numeric', year: 'numeric' }) +
            (stop ? ' · Archived' : '') +
            (weekly ? ' · Weekly' : '') +
            (!t.required ? ' · Optional' : ''),
          archived: !!stop,
          at(day) {
            if ((stop && day > stop) || !eligible(a, day, t)) return plain(day, 'off')
            if (day > now) return plain(day, 'future')
            const amount = amounts.get(slot + day) ?? 0
            // A recorded weekly shortfall applies to the block. A qualifying day
            // on that same date is still a real completion for this particular task.
            const missed = !weekly && misses.has(slot + day)
            const mark: Mark = missed
              ? 'missed'
              : amount >= t.target
                ? 'done'
                : amount > 0
                  ? 'partial'
                  : weekly || !t.required
                    ? 'flex'
                    : day === now
                      ? 'open'
                      : a.plan.miss === 'restart'
                        ? 'review'
                        : 'missed'
            return logged(day, mark, amount, t.target, t.unit)
          },
        })
      }
    }
  }
  return tracks.sort((a, b) => Number(a.archived) - Number(b.archived))
}

export function yearGrid(track: YearTrack, now: string) {
  const start = addDays(now, -364)
  const first = mondayOf(start)
  const visits = range(365).map((i) => track.at(addDays(start, i)))
  const offset = dayNumFor(first, start) - 1
  const weeks = range(53).map((i) => {
    const monday = addDays(first, i * 7)
    return {
      monday,
      month: Number(monday.slice(-2)) <= 7 ? label(monday, { month: 'short' }) : '',
      days: range(7).map((j) => visits[i * 7 + j - offset]?.mark),
    }
  })
  const count = (values: Visit[]) => values.reduce((n, x) => n + Number(x.mark === 'done'), 0)
  const done = count(visits)
  const practice = visits.filter((v) => v.mark === 'practice').length
  const recent = visits.slice(-29, -1)
  const previous = visits.slice(-57, -29)
  const available = (v: Visit) => v.mark !== 'off' && v.mark !== 'unknown' && !v.practice
  const met = count(recent)
  const delta = met - count(previous)
  const compare = recent.some(available) && previous.some(available)
  const change =
    delta === 0
      ? 'Same as the prior 28 days.'
      : Math.abs(delta) + (delta > 0 ? ' more' : ' fewer') + ' than the prior 28 days.'
  const trend = compare
    ? met + (met === 1 ? ' day met' : ' days met') + ' in the 28 days through yesterday. ' + change
    : practice
      ? practice + ' practice ' + (practice === 1 ? 'day' : 'days') + ' shown separately.'
      : visits.at(-1)?.practice
        ? 'Choose a day below to log practice. Official totals start on Day 1.'
        : 'Each green square marks a day you met the target.'
  return {
    start,
    weeks,
    done,
    practice,
    trend,
    legend: (Object.keys(marks) as Mark[]).filter((m) => visits.some((v) => v.mark === m)),
  }
}

export const weekCaption = (day: string) =>
  label(day) + ' – ' + label(addDays(day, 6), { year: 'numeric', month: 'short', day: 'numeric' })
export const visitLabel = (track: YearTrack, v: Visit) =>
  track.group + ', ' + track.title + ', ' + fullDate(v.day) + ', ' + v.detail
