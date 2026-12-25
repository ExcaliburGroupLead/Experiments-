import { addDays } from '../dates.ts'
import { scheduled, isBreak, type State } from '../model.ts'

function average(scores: number[]) {
  return scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '–'
}
function week(s: State, end: string) {
  const from = addDays(end, -6)
  const inWeek = (x: { day: string }) => x.day >= from && x.day <= end
  const tasks = s.planner?.tasks.filter(inWeek) ?? []
  const scores = Object.entries(s.journal).flatMap(([day, entry]) =>
    entry.rating && inWeek({ day }) ? [entry.rating] : [],
  )
  return {
    from,
    end,
    done: tasks.filter((t) => t.done).length,
    planned: tasks.length,
    focus: s.planner?.sessions.filter(inWeek).reduce((total, x) => total + x.minutes, 0) ?? 0,
    days: scores.length,
    rating: average(scores),
  }
}
export function recap(s: State, now: string) {
  // Only closed, rated days. Choose by sample size, never by largest difference.
  const start = addDays(now, -30)
  const rated = Object.entries(s.journal).filter(([d, j]) => j.rating && d >= start && d < now)
  const patterns = s.habits
    .flatMap((h) => {
      if (h.archived || h.kind === 'total') return []
      const hit: number[] = [],
        miss: number[] = []
      for (const [d, j] of rated)
        if (scheduled(h, d) && !isBreak(s, d, h.id)) {
          ;((h.logs[d] || 0) >= h.target ? hit : miss).push(j.rating!)
        }
      if (hit.length < 3 || miss.length < 3) return []
      return [
        { title: h.title, hit: average(hit), miss: average(miss), logged: hit.length, skipped: miss.length },
      ]
    })
    .sort((a, b) => b.logged + b.skipped - a.logged - a.skipped)
  return { current: week(s, now), last: week(s, addDays(now, -7)), pattern: patterns[0] }
}
export function recapLines(s: State, now: string) {
  const { current: a, last: b, pattern: p } = recap(s, now)
  const stats = (v: typeof a) => [
    v.done + ' / ' + v.planned,
    v.focus + ' min',
    v.days ? v.rating + ' / 10' : '–',
  ]
  return {
    stats: stats(a),
    prior: stats(b),
    start: a.from,
    days: a.days,
    pattern: p
      ? 'Over the last 30 full days, you rated the ' +
        p.logged +
        ' days you completed “' +
        p.title +
        '” ' +
        p.hit +
        '/10 on average. On the ' +
        p.skipped +
        ' other scheduled days, you averaged ' +
        p.miss +
        '/10.'
      : 'Rate your day in Journal to compare how you felt on days you met or missed a personal habit.',
  }
}
