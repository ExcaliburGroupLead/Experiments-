import { tasksFor, type DayTask, type Planner } from './planner.ts'

export type AgendaDay = {
  day: string
  total: number
  done: number
  title: string
  detail: string
}

export function taskCount(row: AgendaDay) {
  return (
    row.done + ' of ' + row.total + (row.total === 1 ? ' planned task complete' : ' planned tasks complete')
  )
}

// A moved occurrence belongs to its scheduled day. Its original series date
// controls bulk edits only. Planner tasks never enter habit completion totals.
export function monthAgenda(planner: Planner | undefined, month: string, now: string) {
  const byDay = new Map<string, DayTask[]>()
  const prefix = month.slice(0, 7)
  for (const task of planner?.tasks ?? []) {
    if (!task.day.startsWith(prefix)) continue
    const bucket = byDay.get(task.day) ?? []
    bucket.push(task)
    byDay.set(task.day, bucket)
  }
  const rows = new Map<string, AgendaDay>()
  let total = 0,
    done = 0
  if (planner) {
    for (const day of [...byDay.keys()].sort()) {
      const tasks = byDay.get(day)!
      const next = tasksFor({ ...planner, tasks }, day).find((t) => !t.done)
      const count = tasks.filter((t) => t.done).length
      done += count
      total += tasks.length
      const title = next?.title ?? (tasks.length === 1 ? tasks[0].title : 'All tasks complete')
      let detail = 'Complete'
      if (next) {
        const time = next.time?.split(':')
        const hour = Number(time?.[0])
        const clock = time && (hour % 12 || 12) + ':' + time[1] + (hour < 12 ? ' AM' : ' PM')
        const state = day < now ? 'Overdue' : next.main ? 'Main task' : ''
        detail = [state, clock].filter(Boolean).join(' · ') || (day === now ? 'Today' : 'Planned')
      }
      rows.set(day, { day, total: tasks.length, done: count, title, detail })
    }
  }
  const dates = [...rows.values()]
  const open = dates.filter((r) => r.done < r.total)
  const upcoming = open.filter((r) => r.day >= now)
  const preview =
    dates.length <= 2
      ? dates
      : upcoming.length
        ? upcoming.slice(0, 2)
        : (open.length ? open : dates).slice(-2)
  return { rows, dates, preview, done, total }
}

export type AgendaMonth = ReturnType<typeof monthAgenda>
