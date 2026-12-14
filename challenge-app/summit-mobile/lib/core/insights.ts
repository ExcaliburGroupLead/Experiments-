import { addDays } from '../dates.ts'
import { fullDate, label } from '../model.ts'
import type { Book } from './activity.ts'
import { score } from './score.ts'
import { evidence } from './tracker.ts'

// An attempt may be retired before its scheduled start. It never had any eligible days.
export function plansInRange(book: Book | undefined, start: string, end: string) {
  if (!book || end < start) return []
  return book.attempts.filter((a) => {
    const stop = book.retired?.[a.id] ?? a.lastDay
    return a.start <= end && a.lastDay >= start && stop >= a.start && stop >= start
  })
}

export function planInsights(book: Book | undefined, start: string, end: string, now: string) {
  const attempts = plansInRange(book, start, end)
  if (!book || !attempts.length) return null
  const through = end < now ? end : addDays(now, -1)
  const prior = addDays(start, -1)
  const rows = attempts.map((a) => {
    const data = evidence(book, a.id)
    const stop = book.retired?.[a.id]
    // Score from Day 1, then subtract totals before the window. Trimming evidence first
    // would lose days in a week which started before the window and closed inside it.
    const before = score(a, data, prior)
    const settled = score(a, data, stop && stop < through ? stop : through)
    const live =
      !stop && start <= now && now <= end && a.start <= now && now <= a.lastDay ? score(a, data, now) : null
    const open = (live?.blocks ?? []).flatMap((b) => {
      if (b.start > now || b.end < now) return []
      const task = a.plan.tasks.find((t) => t.id === b.taskId)
      return task?.required ? [{ title: task.title, days: b.days, target: b.target, end: b.end }] : []
    })
    // The projected score includes any quota closing tonight. Keep that in the weekly
    // breakdown until rollover, separate from today's daily and weekday tasks.
    const closing = open.filter((b) => b.end === now)
    const today = live
      ? {
          required: live.required - settled.required - closing.length,
          earned: live.earned - settled.earned - closing.filter((b) => b.days >= b.target).length,
        }
      : null
    return {
      id: a.id,
      title: a.plan.title,
      start: a.start,
      archived: !!stop,
      required: settled.required - before.required,
      earned: settled.earned - before.earned,
      today,
      open,
    }
  })
  return {
    rows,
    through,
    earned: rows.reduce((n, row) => n + row.earned, 0),
    required: rows.reduce((n, row) => n + row.required, 0),
    openCount: rows.reduce((n, row) => n + row.open.length, 0),
  }
}

export type PlanReport = NonNullable<ReturnType<typeof planInsights>>

export function scoreCaption(report: PlanReport) {
  const { required, earned, openCount, through } = report
  const settled = required
    ? earned + ' of ' + required + ' requirements met through ' + fullDate(through) + '.'
    : 'No requirements closed in this period.'
  return openCount
    ? settled + ' ' + openCount + (openCount === 1 ? ' weekly target open.' : ' weekly targets open.')
    : settled
}

export function planDetail(row: PlanReport['rows'][number], now: string) {
  const { today, open, archived, start } = row
  const lines = [(archived ? 'Archived · ' : '') + (start > now ? 'Starts ' : 'Started ') + fullDate(start)]
  if (today?.required)
    lines.push(
      'Today · ' + today.earned + ' of ' + today.required + (today.required === 1 ? ' task' : ' tasks'),
    )
  else if (today && !open.length) lines.push('Off today')
  for (const b of open)
    lines.push(
      b.title +
        ' · ' +
        b.days +
        ' of ' +
        b.target +
        (b.target === 1 ? ' day' : ' days') +
        ' · Ends ' +
        label(b.end),
    )
  return lines.join('\n')
}
