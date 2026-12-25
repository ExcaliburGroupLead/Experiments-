import { z } from 'zod'
import { addDays } from '../dates.ts'

const id = z
  .string()
  .regex(/^[\w-]{1,100}$/)
  .refine((k) => !Object.prototype.hasOwnProperty.call(Object.prototype, k))
export const plannerDay = z
  .string()
  .regex(/^\d{4}-\d\d-\d\d$/)
  .refine((d) => d >= '1900-01-01' && d <= '2199-12-31' && addDays(d, 0) === d, 'Choose a valid date.')
const day = plannerDay
export const cadenceSchema = z.enum(['daily', 'weekdays', 'weekly', 'monthly'])
const stamp = z.number().int().safe().nonnegative()
const title = z.string().trim().min(1, 'Enter a title.').max(120, 'Use at most 120 characters.')
const unique = (values: string[]) => new Set(values).size === values.length
const subtask = z.object({ id, title, done: z.boolean() }).strict()
export const taskSchema = z
  .object({
    id,
    day,
    title,
    priority: z.enum(['low', 'normal', 'high']),
    tag: z.string().trim().max(30, 'Use at most 30 characters for the tag.'),
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time from 00:00 through 23:59.')
      .optional(),
    main: z.boolean(),
    done: z.boolean(),
    subtasks: z
      .array(subtask)
      .max(20, 'A task can have up to 20 steps.')
      .refine((xs) => unique(xs.map((x) => x.id)), 'Duplicate step.'),
    goalId: id.optional(),
    // Original date gives the series a stable order after a single task moves.
    series: z.object({ id, cadence: cadenceSchema, date: day }).strict().optional(),
  })
  .strict()
const sessionSchema = z
  .object({
    id,
    day,
    taskId: id,
    minutes: z
      .number()
      .int('Choose whole minutes.')
      .min(15, 'Choose at least 15 minutes.')
      .max(90, 'Choose at most 90 minutes.'),
    habitId: id.optional(),
  })
  .strict()
const timerSchema = sessionSchema
  .extend({ remainingMs: stamp, runningSince: stamp.optional() })
  .strict()
  .refine((t) => t.remainingMs <= t.minutes * 60000, 'Invalid timer duration.')
const offDay = z.object({ habitId: id, day }).strict()
const slot = (x: { habitId?: string; day: string }) => x.habitId + ':' + x.day

export const plannerSchema = z
  .object({
    tasks: z.array(taskSchema),
    sessions: z.array(sessionSchema),
    timer: timerSchema.optional(),
    breaks: z.array(offDay),
  })
  .strict()
  .superRefine(({ tasks, sessions, timer, breaks }, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message })
    const byId = new Map(tasks.map((t) => [t.id, t]))
    if (byId.size !== tasks.length) issue('Duplicate task.')
    const groups = new Map<string, { cadence: string; dates: Set<string> }>()
    for (const { series } of tasks) {
      if (!series) continue
      const group = groups.get(series.id) ?? { cadence: series.cadence, dates: new Set<string>() }
      if (group.cadence !== series.cadence || group.dates.has(series.date))
        issue('Invalid or repeated date in a task series.')
      group.dates.add(series.date)
      if (group.dates.size > 365) issue('A task series supports up to 365 occurrences.')
      groups.set(series.id, group)
    }
    if (!unique(tasks.filter((t) => t.main).map((t) => t.day)))
      issue('Only one main task is allowed per day.')
    if (!unique([...sessions.map((s) => s.id), ...(timer ? [timer.id] : [])]))
      issue('Duplicate focus session.')
    const rest = new Set(breaks.map(slot))
    if (rest.size !== breaks.length) issue('Duplicate day off.')
    if (sessions.some((s) => !byId.has(s.taskId))) issue('A focus session has no matching task.')
    if (sessions.some((s) => s.habitId && rest.has(slot(s))))
      issue('A focused habit already has minutes for that day.')
    if (timer?.habitId && rest.has(slot(timer))) issue('The running timer overlaps planned rest.')
    if (timer && byId.get(timer.taskId)?.day !== timer.day)
      issue('An active timer must stay on its original task and date.')
  })
export type Planner = z.infer<typeof plannerSchema>
export type DayTask = z.infer<typeof taskSchema>
export type Subtask = z.infer<typeof subtask>
export type FocusSession = z.infer<typeof sessionSchema>
export type FocusTimer = z.infer<typeof timerSchema>
export const emptyPlanner = (): Planner => ({ tasks: [], sessions: [], breaks: [] })
export function plannerError(error: unknown): string {
  if (error instanceof z.ZodError) return error.issues[0]?.message ?? 'Check your task and try again.'
  return error instanceof Error ? error.message : 'Could not save your changes. Please try again.'
}

type HabitRef = {
  id: string
  kind: 'check' | 'count' | 'total'
  unit: string
  archived: boolean
  start: string
  end?: string
  weekdays: number[]
  logs: Record<string, number>
}
const minuteUnit = (h: Pick<HabitRef, 'kind' | 'unit'>) =>
  h.kind === 'count' && /^(mins?|minutes?)$/i.test(h.unit.trim())
export function isMinuteHabit(h: Pick<HabitRef, 'kind' | 'unit' | 'archived'>) {
  return !h.archived && minuteUnit(h)
}
export const isBreak = (p: Planner | undefined, habitId: string, date: string) =>
  !!p?.breaks.some((x) => x.habitId === habitId && x.day === date)
export function eligibleMinuteHabit(h: HabitRef, date: string, p?: Planner) {
  return (
    isMinuteHabit(h) &&
    date >= h.start &&
    (!h.end || date <= h.end) &&
    h.weekdays.includes(new Date(date + 'T12:00:00').getDay()) &&
    !isBreak(p, h.id, date)
  )
}
// Preserve the original attribution when a goal or habit is later archived.
// Only new credits use today's eligibility test.
export function verifyPlanner(p: Planner | undefined, habits: readonly HabitRef[]) {
  if (!p) return
  const byId = new Map(habits.map((h) => [h.id, h]))
  for (const t of p.tasks) {
    if (t.goalId && byId.get(t.goalId)?.kind !== 'total')
      throw Error('Choose an existing goal for this milestone.')
  }
  for (const entry of p.breaks) {
    const h = byId.get(entry.habitId)
    if (!h || h.kind === 'total') throw Error('Days off are available only for personal habits.')
    if (h.logs[entry.day] > 0)
      throw Error('This habit already has progress. Remove the check-in before planning a day off.')
  }
  for (const s of p.sessions) {
    if (!s.habitId) continue
    const h = byId.get(s.habitId)
    if (!h || !minuteUnit(h)) throw Error('A habit with focus history must keep minutes as its unit.')
  }
  if (p.timer?.habitId) {
    const h = byId.get(p.timer.habitId)
    if (!h || !minuteUnit(h)) throw Error('Choose a minute habit for the active timer.')
  }
}

const weight = { high: 0, normal: 1, low: 2 }
export function tasksFor(p: Planner, date: string): DayTask[] {
  return p.tasks
    .filter((t) => t.day === date)
    .sort(
      (a, b) =>
        Number(b.main) - Number(a.main) ||
        Number(a.done) - Number(b.done) ||
        weight[a.priority] - weight[b.priority] ||
        (a.time ?? '24:00').localeCompare(b.time ?? '24:00'),
    )
}
export function putTask(p: Planner, input: DayTask, today: string): Planner {
  const task = taskSchema.parse(input)
  if (task.day > day.parse(today) && (task.done || task.subtasks.some((s) => s.done)))
    throw Error('Future tasks and steps can be planned now and checked off on their date.')
  if (p.timer?.taskId === task.id && task.day !== p.timer.day)
    throw Error('Finish or cancel this timer before moving the task.')
  const tasks = p.tasks.map((t) => {
    if (t.id === task.id) return task
    return task.main && t.main && t.day === task.day ? { ...t, main: false } : t
  })
  if (!tasks.includes(task)) tasks.push(task)
  return { ...p, tasks }
}
export function removeTask(p: Planner, taskId: string): Planner {
  if (p.timer?.taskId === taskId) throw Error('Finish or cancel the active timer before removing this task.')
  if (p.sessions.some((s) => s.taskId === taskId))
    throw Error('Tasks with recorded focus time are kept for your history.')
  const tasks = p.tasks.filter((t) => t.id !== taskId)
  return tasks.length === p.tasks.length ? p : { ...p, tasks }
}
export function setBreak(
  p: Planner,
  habitId: string,
  date: string,
  enabled: boolean,
  today: string,
): Planner {
  const request = offDay.parse({ habitId, day: date })
  if (isBreak(p, habitId, date) === enabled) return p
  if (!enabled) return { ...p, breaks: p.breaks.filter((b) => slot(b) !== slot(request)) }
  if (date < day.parse(today)) throw Error('Plan a day off for today or a future date.')
  if (p.timer?.habitId === habitId && p.timer.day === date)
    throw Error('Finish or discard the linked focus session first.')
  if (p.sessions.some((s) => s.habitId === habitId && s.day === date))
    throw Error('This habit already has recorded focus time.')
  return { ...p, breaks: [...p.breaks, request] }
}

export const focusMinutes = (p: Planner, taskId: string) =>
  p.sessions.reduce((total, s) => (s.taskId === taskId ? total + s.minutes : total), 0)
export const habitMinutes = (p: Planner, habitId: string, date: string) =>
  p.sessions.reduce((total, s) => (s.habitId === habitId && s.day === date ? total + s.minutes : total), 0)

// Reconstruct the countdown from the last resume timestamp, including time
// in the background. Clamp a clock rewind to the last stored balance.
export function focusLeft(t: FocusTimer, nowMs: number): number {
  if (t.runningSince === undefined) return t.remainingMs
  return Math.max(0, t.remainingMs - Math.max(0, nowMs - t.runningSince))
}
export function startFocus(p: Planner, input: FocusSession, nowMs: number, today: string): Planner {
  if (p.timer) throw Error('Finish or cancel the active timer first.')
  const session = sessionSchema.parse(input)
  if (session.day !== day.parse(today) || !p.tasks.some((t) => t.id === session.taskId && t.day === today))
    throw Error('Pick a task scheduled for today.')
  if (p.sessions.some((s) => s.id === session.id)) throw Error('This session was already recorded.')
  if (session.habitId && isBreak(p, session.habitId, today))
    throw Error('Choose another habit or remove its day off.')
  return {
    ...p,
    timer: { ...session, remainingMs: session.minutes * 60000, runningSince: stamp.parse(nowMs) },
  }
}
export function pauseFocus(p: Planner, nowMs: number, timerId?: string): Planner {
  const t = p.timer
  if (!t || (timerId !== undefined && t.id !== timerId) || t.runningSince === undefined) return p
  const { runningSince, ...rest } = t
  return { ...p, timer: { ...rest, remainingMs: focusLeft(t, stamp.parse(nowMs)) } }
}
export function resumeFocus(p: Planner, nowMs: number, timerId?: string): Planner {
  const t = p.timer
  if (!t || (timerId !== undefined && t.id !== timerId) || t.runningSince !== undefined || !t.remainingMs)
    return p
  return { ...p, timer: { ...t, runningSince: stamp.parse(nowMs) } }
}
export function cancelFocus(p: Planner, timerId: string): Planner {
  if (p.timer?.id !== timerId) return p
  const { timer, ...rest } = p
  return rest
}
export function finishFocus(
  p: Planner,
  timerId: string,
  nowMs: number,
  today: string,
  habitId?: string | null,
): Planner {
  if (p.sessions.some((s) => s.id === timerId)) return p
  const t = p.timer
  if (!t || t.id !== timerId) throw Error('This timer is no longer active.')
  if (t.day > day.parse(today) || focusLeft(t, stamp.parse(nowMs)) > 0)
    throw Error('Wait for the timer to finish.')
  const linked = habitId === undefined ? t.habitId : habitId
  if (linked != null && isBreak(p, linked, t.day))
    throw Error('Choose a habit without a day off or save just the session.')
  const session: FocusSession = { id: t.id, day: t.day, taskId: t.taskId, minutes: t.minutes }
  if (linked != null) session.habitId = id.parse(linked)
  return { ...cancelFocus(p, timerId), sessions: [...p.sessions, session] }
}

// Resolve exactly one date and one clock phrase. Unrecognized input stays in
// the title, and the caller can preview and override the result before saving.
const dateWords =
  /(?:^|\s)(?:on\s+)?(today|tonight|tomorrow|in\s+\d{1,3}\s+days?|(?:on\s+|next\s+)(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|\d{4}-\d\d-\d\d)(?=\s|$|,)/i
const clock = /(?:^|\s)((?:at|by)\s+)?(\d{1,2})(?::(\d\d))?(?:\s*([ap])\.?m\.?)?(?=\s|$|,)/gi
const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
export function parseQuick(
  text: string,
  baseDay: string,
  today = baseDay,
): { title: string; day: string; time?: string } {
  const result: { title: string; day: string; time?: string } = {
    title: text.trim().replace(/\s+/g, ' '),
    day: baseDay,
  }
  result.title = result.title.replace(dateWords, (phrase: string, token: string) => {
    const word = token.toLowerCase()
    const weekday = weekdays.indexOf(word.replace(/^(?:on|next) /, ''))
    let next = today
    if (weekday >= 0) next = addDays(today, (weekday - new Date(today + 'T12:00:00').getDay() + 7) % 7 || 7)
    else if (word === 'tomorrow') next = addDays(today, 1)
    else if (word.startsWith('in ')) next = addDays(today, Number(word.split(' ')[1]))
    else if (word.includes('-')) next = word
    if (!day.safeParse(next).success) return phrase
    result.day = next
    return ' '
  })
  result.title = result.title.replace(
    clock,
    (
      phrase: string,
      at: string | undefined,
      hourText: string,
      minutes: string | undefined,
      meridian: string | undefined,
    ) => {
      // Bare ‘by 10’ can describe a quantity. Require a clock marker there.
      if (result.time || (!minutes && !meridian && at?.trim().toLowerCase() !== 'at')) return phrase
      let h = Number(hourText)
      if (Number(minutes ?? '0') > 59 || h > 23) return phrase
      if (meridian) {
        if (h < 1 || h > 12) return phrase
        h = (h % 12) + (meridian.toLowerCase() === 'p' ? 12 : 0)
      }
      result.time = String(h).padStart(2, '0') + ':' + (minutes ?? '00')
      return ' '
    },
  )
  result.title = result.title
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^,\s*|\s*,$/g, '')
  return result
}
