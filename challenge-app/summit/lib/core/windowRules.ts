// Opt-in scoring experiment. Never unwrap this snapshot into the current activity book.
import { z } from 'zod'
import { addDays } from '../dates.ts'
import { parseAttempt, presetIds, scheduledOn, type Attempt, type Task } from './plan.ts'
import { score, type Block, type Evidence } from './score.ts'

const minimum = z.number().int().min(1).max(365)
const taskRule = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('qualifyingDays'), taskId: z.string(), minimum }).strict(),
  z.object({ kind: z.literal('total'), taskId: z.string() }).strict(),
])
const success = z.discriminatedUnion('kind', [
  // Unlisted tasks keep their scheduled daily or weekly requirements.
  z.object({ kind: z.literal('perTask'), overrides: z.array(taskRule).max(12) }).strict(),
  z.object({ kind: z.literal('completeDays'), minimum }).strict(),
])
const snapshot = z
  .object({
    format: z.literal('summit-custom-rules-1'),
    attempt: z.unknown().transform(parseAttempt),
    success,
    finish: z.enum(['window', 'early']).default('window'),
  })
  .strict()
export type RuleSnapshot = z.infer<typeof snapshot>

function calendar(a: Attempt) {
  return Array.from({ length: a.plan.days }, (_, i) => addDays(a.start, i))
}

function requiredOn(a: Attempt, day: string) {
  return a.plan.tasks.filter((t) => t.required && scheduledOn(t, day))
}

/** Validate a distinct, immutable edition at the import or confirmation boundary. */
export function parseRules(input: unknown): RuleSnapshot {
  const rules = snapshot.parse(input)
  const { attempt, success } = rules
  const tasks = attempt.plan.tasks
  if (presetIds.some((id) => id === attempt.plan.id)) throw Error('Choose a separate custom plan ID.')
  const dates = calendar(attempt)
  for (const task of tasks) {
    if (task.required && !dates.some((day) => scheduledOn(task, day)))
      throw Error('A required task has no scheduled dates.')
  }
  if (success.kind === 'completeDays') {
    if (tasks.some((t) => t.required && t.schedule.kind === 'quota'))
      throw Error('A weekly quota has no required daily slot.')
    if (dates.filter((day) => requiredOn(attempt, day).length > 0).length < success.minimum)
      throw Error('Too few scheduled days for this minimum.')
  } else {
    const seen = new Set<string>()
    for (const rule of success.overrides) {
      const task = tasks.find((t) => t.id === rule.taskId)
      if (!task || seen.has(rule.taskId)) throw Error('Expected one rule per known task.')
      seen.add(rule.taskId)
      if (task.schedule.kind === 'quota') throw Error('Keep weekly quotas separate from window rules.')
      if (rule.kind === 'total' && task.kind === 'check') throw Error('Use qualifying days for checks.')
      if (rule.kind === 'qualifyingDays' && rule.minimum > dates.filter((d) => scheduledOn(task, d)).length)
        throw Error('Too few scheduled days for this minimum.')
      Object.freeze(rule)
    }
    Object.freeze(success.overrides)
  }
  Object.freeze(success)
  return Object.freeze(rules)
}

// A correction replaces an event in full. Zero retracts it. Revisions come from the caller.
const eventSchema = z
  .object({
    id: z.string().regex(/^[\w-]{1,100}$/),
    revision: z.number().int().positive().safe(),
    attemptId: z.string(),
    taskId: z.string(),
    day: z
      .string()
      .regex(/^\d{4}-\d\d-\d\d$/)
      .refine((d) => d >= '1900-01-01' && d <= '2199-12-31' && addDays(d, 0) === d),
    amount: z.number().finite().min(0).max(1e12),
  })
  .strict()
export type RuleEvent = z.infer<typeof eventSchema>

function trackingDay(attempt: Attempt, now: Date) {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone: attempt.zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  })
  const fields = new Map(format.formatToParts(now).map((p) => [p.type, p.value]))
  const date = [fields.get('year'), fields.get('month'), fields.get('day')].join('-')
  return Number(fields.get('hour')) < attempt.cutoff ? addDays(date, -1) : date
}

// Reject conflicting retries even when a newer revision also exists. Canonical ID
// order makes sums reproducible when two clients receive the same batch out of order.
function resolve(attempt: Attempt, events: readonly RuleEvent[], today: string) {
  const tasks = new Map(attempt.plan.tasks.map((t) => [t.id, t]))
  const revisions = new Map<string, RuleEvent>()
  const latest = new Map<string, RuleEvent>()
  for (const input of events) {
    const e = eventSchema.parse(input)
    const task = tasks.get(e.taskId)
    if (e.attemptId !== attempt.id || !task) throw Error('Wrong attempt or task.')
    if (task.kind === 'check' && e.amount !== 0 && e.amount !== 1) throw Error('A check counts once.')
    const key = e.id + ':' + e.revision
    const retry = revisions.get(key)
    if (retry && JSON.stringify(retry) !== JSON.stringify(e)) throw Error('Conflicting event revision.')
    revisions.set(key, e)
    const previous = latest.get(e.id)
    if (previous && previous.taskId !== e.taskId) throw Error('An event cannot change tasks.')
    if (!previous || e.revision > previous.revision) latest.set(e.id, e)
  }
  const amounts = new Map<string, { task: Task; day: string; values: number[] }>()
  for (const id of [...latest.keys()].sort()) {
    const e = latest.get(id)!
    const task = tasks.get(e.taskId)!
    if (
      !e.amount ||
      e.day > today ||
      e.day < attempt.start ||
      e.day > attempt.lastDay ||
      !scheduledOn(task, e.day)
    )
      continue
    const key = e.taskId + ':' + e.day
    const bucket = amounts.get(key) ?? { task, day: e.day, values: [] }
    bucket.values.push(e.amount)
    amounts.set(key, bucket)
  }
  const slots = new Map<string, Evidence>()
  for (const [key, { task, day, values }] of amounts) {
    slots.set(key, { day, taskId: task.id, amount: task.kind === 'check' ? 1 : sumAmounts(values) })
  }
  return slots
}

export type Requirement = {
  kind: 'daily' | 'weekly' | 'total' | 'qualifyingDays' | 'completeDays'
  taskId: string | null
  required: boolean
  earned: number
  target: number
  met: boolean
  // A closed shortfall may be corrected later. It never automatically resets the attempt.
  shortfall: boolean
}

// Compensate for rounding when a long window accumulates fractional amounts.
function sumAmounts(values: number[]) {
  let sum = 0
  let correction = 0
  for (const value of values) {
    const increment = value - correction
    const next = sum + increment
    correction = next - sum - increment
    sum = next
  }
  return sum
}

function reaches(value: number, target: number) {
  return value >= target || target - value <= target * Number.EPSILON * 4
}

/** Recompute from the selected activity dates, even after a late correction. */
export function evaluateRules(input: RuleSnapshot, events: readonly RuleEvent[], now: Date) {
  const { attempt, success, finish } = parseRules(input)
  const today = trackingDay(attempt, now)
  const closed = today > attempt.lastDay
  const dates = calendar(attempt)
  const slots = resolve(attempt, events, today)
  const amount = (task: Task, day: string) => slots.get(task.id + ':' + day)?.amount ?? 0
  const qualifies = (task: Task, day: string) => reaches(amount(task, day), task.target)
  const requirements: Requirement[] = []
  const blocks: Block[] = attempt.plan.tasks.some((t) => t.schedule.kind === 'quota')
    ? score(attempt, [...slots.values()], today).blocks.map((block) => ({
        ...block,
        closed: block.end < today,
      }))
    : []

  if (success.kind === 'completeDays') {
    const earned = dates.filter((day) => {
      const due = requiredOn(attempt, day)
      return due.length > 0 && due.every((task) => qualifies(task, day))
    }).length
    const met = earned >= success.minimum
    requirements.push({
      kind: 'completeDays',
      taskId: null,
      required: true,
      earned,
      target: success.minimum,
      met,
      shortfall: closed && !met,
    })
  }

  for (const task of attempt.plan.tasks) {
    if (success.kind === 'completeDays' && task.required) continue
    const identity = { taskId: task.id, required: task.required }
    const rule = success.kind === 'perTask' ? success.overrides.find((r) => r.taskId === task.id) : undefined
    const scheduled = dates.filter((day) => scheduledOn(task, day))
    if (rule) {
      const total = rule.kind === 'total'
      const earned = total
        ? sumAmounts(scheduled.map((day) => amount(task, day)))
        : scheduled.filter((day) => qualifies(task, day)).length
      const target = total ? task.target : rule.minimum
      const met = reaches(earned, target)
      requirements.push({ ...identity, kind: rule.kind, earned, target, met, shortfall: closed && !met })
    } else if (task.schedule.kind === 'quota') {
      // The live quota can be met before the block closes.
      const weekly = blocks.filter((block) => block.taskId === task.id)
      const earned = weekly.filter((block) => block.days >= block.target).length
      const target = attempt.plan.days / 7
      const shortfall = weekly.some((block) => block.closed && block.days < block.target)
      requirements.push({ ...identity, kind: 'weekly', earned, target, met: earned === target, shortfall })
    } else {
      const earned = scheduled.filter((day) => qualifies(task, day)).length
      const target = scheduled.length
      const shortfall = scheduled.some((day) => day < today && !qualifies(task, day))
      requirements.push({
        ...identity,
        kind: 'daily',
        earned,
        target,
        met: target > 0 && earned === target,
        shortfall,
      })
    }
  }
  const required = requirements.filter((r) => r.required)
  const met = required.every((r) => r.met)
  const finished = closed || (finish === 'early' && met)
  const review = attempt.plan.miss === 'restart' && required.some((r) => r.shortfall)
  return { today, requirements, blocks, finished, won: finished && met, review }
}
