import { z } from 'zod'
import type { State, Habit } from '../model.ts'
import { addDays, dayNumFor } from '../dates.ts'
import { parseAttempt, scheduledOn, type Attempt, type Task } from './plan.ts'

const id = z
  .string()
  .regex(/^[\w-]{1,100}$/)
  .refine((k) => !Object.prototype.hasOwnProperty.call(Object.prototype, k))
const day = z
  .string()
  .regex(/^\d{4}-\d\d-\d\d$/)
  .refine((d) => d >= '1900-01-01' && d <= '2199-12-31' && addDays(d, 0) === d)
const target = z.object({ attemptId: id, taskId: id }).strict()
const slot = target.extend({ day }).strict()
const activity = z
  .object({
    id,
    day,
    amount: z.number().finite().positive().max(1e12),
    metric: id,
    unit: z.string().max(24),
    tasks: z.array(target).min(1),
    goals: z.array(id),
    outdoor: id.optional(),
  })
  .strict()
export const bookSchema = z
  .object({
    attempts: z.array(z.unknown().transform((x) => parseAttempt(x))),
    activities: z.array(activity),
    misses: z.array(slot),
    retired: z.record(id, day).optional(),
  })
  .strict()
export type Book = z.infer<typeof bookSchema>
export type Activity = z.infer<typeof activity>
export type Target = z.infer<typeof target>
export const emptyBook = (): Book => ({ attempts: [], activities: [], misses: [] })
export const key = (t: Target) => t.attemptId + ':' + t.taskId
export const eligible = (a: Attempt, d: string, t: Task) =>
  a.start <= d && a.lastDay >= d && scheduledOn(t, d)
export const matches = (source: Task, t: Task) =>
  source.kind === t.kind && source.unit === t.unit && source.metric === t.metric
export const isSession = (unit: string) => /^(session|time|workout)s?$/i.test(unit)
export const goalPace = (remaining: number, daysLeft: number, unit: string) => {
  const rate = pace(
    remaining,
    daysLeft,
    isSession(unit) || /^(books?|days?|pages?|visits?|steps?|reps?|chapters?)$/i.test(unit),
  )
  return rate === null ? null : Math.ceil(rate * 100) / 100
}
export const accepts = (h: Habit, d: string, unit: string) =>
  h.kind === 'total' &&
  !h.milestoneGoal &&
  !h.linked &&
  d >= h.start &&
  (!h.end || d <= h.end) &&
  (isSession(h.unit) ||
    (!!unit &&
      (h.unit.toLowerCase() === unit.toLowerCase() ||
        (unit === 'min' && /^(mins?|minutes?)$/i.test(h.unit)))))
export function goalAmount(s: State, id: string, until = '2199-12-31'): number {
  const goal = s.habits.find((h) => h.id === id)
  if (!goal) return 0
  return (
    s.challenges?.activities.reduce(
      (n, e) => (e.day <= until && e.goals.includes(id) ? n + (isSession(goal.unit) ? 1 : e.amount) : n),
      0,
    ) ?? 0
  )
}
export const pace = (remaining: number, daysLeft: number, whole: boolean) => {
  if (daysLeft <= 0) return null
  const n = (Math.max(0, remaining) * 7) / daysLeft
  return whole ? Math.ceil(n) : n
}

// Validate both sides of every link. A second allocation to one task on a
// given date must never be silently merged with its existing daily total.
export function verifyBook(s: State) {
  const b = s.challenges
  if (!b) return
  const ids = new Set([...s.habits, ...s.runs].map((x) => x.id))
  const unique = (k: string) => {
    if (ids.has(k)) throw Error('Duplicate activity or challenge.')
    ids.add(k)
  }
  const index = new Map(b.attempts.map((a) => [a.id, a]))
  for (const a of b.attempts) {
    unique(a.id)
    if (a.plan.id === 'hard75' || a.plan.id === 'soft75')
      throw Error('Use the original program for a named 75 attempt.')
  }
  for (const id of Object.keys(b.retired ?? {})) if (!index.has(id)) throw Error('Unknown archived attempt.')
  const occupied = new Set<string>()
  const lookup = (t: Target, d: string) => {
    const a = index.get(t.attemptId),
      task = a?.plan.tasks.find((x) => x.id === t.taskId)
    const k = key(t) + ':' + d
    if (!a || !task || !eligible(a, d, task) || occupied.has(k) || d > (b.retired?.[a.id] ?? a.lastDay))
      throw Error('Invalid or repeated challenge credit.')
    occupied.add(k)
    return { task, a }
  }
  const goals = new Map(s.habits.map((g) => [g.id, g]))
  const runs = new Map(s.runs.map((r) => [r.id, r]))
  for (const e of b.activities) {
    unique(e.id)
    if (
      new Set(e.tasks.map((x) => x.attemptId)).size !== e.tasks.length ||
      new Set(e.goals).size !== e.goals.length
    )
      throw Error('Duplicate destination.')
    const tasks = e.tasks.map((t) => lookup(t, e.day).task)
    if (
      tasks.some(
        (t) =>
          t.metric !== e.metric ||
          t.unit !== e.unit ||
          !matches(tasks[0], t) ||
          (t.kind === 'check' && e.amount !== 1),
      )
    )
      throw Error('Incompatible activity.')
    for (const g of e.goals) {
      const goal = goals.get(g)
      if (!goal || !accepts(goal, e.day, e.unit))
        throw Error('Unlink this challenge credit before changing the goal unit, dates or source.')
    }
    if (e.outdoor) {
      const r = runs.get(e.outdoor),
        k = e.outdoor + ':workout2:' + e.day
      if (
        !r ||
        r.defId !== 'hard75' ||
        e.metric !== 'walk' ||
        e.unit !== 'min' ||
        e.amount < 45 ||
        !r.days[e.day]?.workout2?.done ||
        e.day < r.startDate ||
        e.day > addDays(r.startDate, 74) ||
        occupied.has(k)
      )
        throw Error('Check the outdoor credit before changing the workout or date.')
      occupied.add(k)
    }
  }
  // The same day can have a partial amount and a confirmed miss.
  occupied.clear()
  for (const x of b.misses) {
    const { task, a } = lookup(x, x.day)
    if (
      !task.required ||
      a.plan.miss !== 'restart' ||
      (task.schedule.kind === 'quota' && dayNumFor(a.start, x.day) % 7 !== 0)
    )
      throw Error('Only required strict tasks can be marked missed.')
  }
}

// Editing the original checklist is an explicit override of that destination.
export function disconnectOutdoor(s: State, runId: string, d: string): State {
  const b = s.challenges
  if (!b?.activities.some((e) => e.outdoor === runId && e.day === d)) return s
  return {
    ...s,
    challenges: {
      ...b,
      activities: b.activities.map((e) => {
        if (e.outdoor !== runId || e.day !== d) return e
        const { outdoor, ...rest } = e
        return rest
      }),
    },
  }
}
