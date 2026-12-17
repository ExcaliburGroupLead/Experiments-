import { addDays, toDateKey } from '../dates.ts'
import {
  cadenceSchema,
  plannerDay,
  plannerSchema,
  putTask,
  taskSchema,
  type DayTask,
  type Planner,
} from './planner.ts'

export type Cadence = NonNullable<DayTask['series']>['cadence']
export const cadenceLabels: Record<Cadence, string> = {
  daily: 'Daily',
  weekdays: 'Weekdays',
  weekly: 'Weekly',
  monthly: 'Monthly',
}

function weekend(day: string) {
  const weekday = new Date(day + 'T12:00:00').getDay()
  return weekday === 0 || weekday === 6
}

// Build each monthly date from the original day. A January 31 series can
// land on February 28 and still return to the 31st in March.
export function repeatDates(start: string, cadence: Cadence, count: number): string[] {
  if (!Number.isInteger(count) || count < 2 || count > 365) throw Error('Choose 2 to 365 occurrences.')
  if (!plannerDay.safeParse(start).success) throw Error('Choose a valid start date.')
  if (!cadenceSchema.safeParse(cadence).success) throw Error('Choose a repeat schedule.')
  if (cadence === 'weekdays' && weekend(start))
    throw Error('Start a weekday series on Monday through Friday.')
  const [year, month, date] = start.split('-').map(Number)
  const dates = [start]
  for (let i = 1; i < count; i++) {
    const previous = dates[i - 1]
    let next: string
    if (cadence === 'monthly') {
      const last = new Date(year, month + i, 0, 12).getDate()
      next = toDateKey(new Date(year, month + i - 1, Math.min(date, last), 12))
    } else {
      next = addDays(previous, cadence === 'weekly' ? 7 : 1)
      if (cadence === 'weekdays') while (weekend(next)) next = addDays(next, 1)
    }
    if (next > '2199-12-31' || next <= previous)
      throw Error('Choose fewer occurrences or an earlier start date.')
    dates.push(next)
  }
  return dates
}

// Each occurrence is a normal planner task. The operation commits once so
// a failed write can never leave half a series, and opening a date is read-only.
export function createSeries(
  p: Planner,
  input: DayTask,
  today: string,
  cadence: Cadence,
  count: number,
  uid: () => string,
): Planner {
  const task = taskSchema.parse(input)
  if (task.series || p.tasks.some((t) => t.id === task.id)) throw Error('Start a repeat from a new task.')
  if (task.day < plannerDay.parse(today)) throw Error('Start a repeat today or later.')
  if (task.done || task.subtasks.some((s) => s.done))
    throw Error('Start a repeat with unchecked tasks and steps.')
  const dates = repeatDates(task.day, cadence, count)
  const id = uid()
  if (p.tasks.some((t) => t.series?.id === id)) throw Error('This series already exists. Reopen the planner.')
  const first = putTask(p, { ...task, series: { id, cadence, date: task.day } }, today)
  const mainDates = new Set(p.tasks.filter((t) => t.main).map((t) => t.day))
  const copies = dates.slice(1).map((date) => ({
    ...task,
    id: uid(),
    day: date,
    series: { id, cadence, date },
    main: task.main && !mainDates.has(date),
    subtasks: task.subtasks.map((s) => ({ ...s, id: uid() })),
  }))
  return plannerSchema.parse({ ...first, tasks: [...first.tasks, ...copies] })
}

function fromTask(p: Planner, id: string, today: string) {
  const selected = p.tasks.find((t) => t.id === id)
  const group = selected?.series
  if (!selected || !group || selected.done || selected.day < today || group.date < today) return
  const protectedIds = new Set(p.sessions.map((s) => s.taskId))
  if (p.timer) protectedIds.add(p.timer.taskId)
  // Keep completed work, active timers and individually moved past dates
  // intact, including tasks for which a credited habit was later corrected.
  const editable = new Set(
    p.tasks
      .filter(
        (t) =>
          t.series?.id === group.id &&
          t.series.date >= group.date &&
          t.day >= today &&
          !t.done &&
          !t.subtasks.some((s) => s.done) &&
          !protectedIds.has(t.id),
      )
      .map((t) => t.id),
  )
  return { selected, editable }
}

export function editSeries(p: Planner, input: DayTask, today: string): Planner {
  const src = fromTask(p, input.id, today)
  const task = taskSchema.parse(input)
  if (!src || task.day < today || task.series?.id !== src.selected.series?.id)
    throw Error('Choose an open occurrence from today or later.')
  const { selected, editable } = src
  // Only propagate fields actually changed here. Keep any unrelated overrides,
  // step edits, independent main tasks, and rescheduled dates on later copies.
  const fields: Partial<DayTask> = {}
  for (const key of ['title', 'time', 'priority', 'tag', 'goalId'] as const) {
    if (task[key] !== selected[key]) Object.assign(fields, { [key]: task[key] })
  }
  const next = putTask(p, { ...task, series: selected.series }, today)
  return {
    ...next,
    tasks: next.tasks.map((t) => (t.id !== selected.id && editable.has(t.id) ? { ...t, ...fields } : t)),
  }
}

export function removableCount(p: Planner, id: string, today: string): number {
  return fromTask(p, id, today)?.editable.size ?? 0
}
export function removeSeries(p: Planner, id: string, today: string): Planner {
  const scope = fromTask(p, id, plannerDay.parse(today))
  if (!scope?.editable.size) throw Error('No unstarted tasks remain from this date.')
  return { ...p, tasks: p.tasks.filter((t) => !scope.editable.has(t.id)) }
}
