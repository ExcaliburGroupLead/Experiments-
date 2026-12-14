import { addDays, mondayOf } from '../dates.ts'
import { scheduledOn, type Attempt, type Task } from './plan.ts'

type Slot = { day: string; taskId: string }
export type Evidence = Slot & { amount: number; rest?: boolean; missed?: boolean }
export type Block = {
  taskId: string
  start: string
  end: string
  days: number
  target: number
  closed: boolean
}
export type Score = {
  blocks: Block[]
  required: number
  earned: number
  review: boolean
  restartDue: boolean
  firstReview: Slot | null
  firstMiss: Slot | null
  finished: boolean
  won: boolean
}

/** Scheduled actions, including optional tasks and opportunities in an open weekly block. */
export function due(a: Attempt, d: string): string[] {
  if (d < a.start || d > a.lastDay) return []
  return a.plan.tasks.filter((t) => scheduledOn(t, d)).map((t) => t.id)
}

// Quantities arrive in the target task's unit after activity allocation.
// Aggregate by day before testing a threshold, so each task is earned at most once per date.
function bySlot(a: Attempt, evidence: readonly Evidence[], asOf: string) {
  const rows = new Map<string, Evidence>()
  for (const e of evidence) {
    if (e.day < a.start || e.day > a.lastDay || e.day > asOf) continue
    if (!Number.isFinite(e.amount) || e.amount < 0) throw new Error('Invalid activity amount.')
    const key = e.day + ':' + e.taskId
    const existing = rows.get(key)
    if (!existing) rows.set(key, { ...e })
    else {
      existing.amount += e.amount
      existing.missed ||= e.missed
      existing.rest ||= e.rest
    }
  }
  return rows
}

/** asOf is the last closed date, inclusive. Pass yesterday for the official score on a live day. */
export function score(a: Attempt, evidence: readonly Evidence[], asOf: string): Score {
  const result: Score = {
    blocks: [],
    required: 0,
    earned: 0,
    review: false,
    restartDue: false,
    firstReview: null,
    firstMiss: null,
    finished: asOf >= a.lastDay,
    won: false,
  }
  const rows = bySlot(a, evidence, asOf)
  const rests = new Set<string>()
  const current = new Map<string, Block>()

  function settle(t: Task, day: string, met: boolean, missed: boolean) {
    if (!t.required) return
    result.required++
    if (met && !missed) result.earned++
    else if (a.plan.miss === 'restart') {
      const slot = { day, taskId: t.id }
      if (missed) result.firstMiss ??= slot
      else result.firstReview ??= slot
    }
  }

  for (let i = 0; i < a.plan.days; i++) {
    const day = addDays(a.start, i)
    if (day > asOf) break
    for (const t of a.plan.tasks) {
      if (!scheduledOn(t, day)) continue
      const entry = rows.get(day + ':' + t.id)
      const missed = !!entry?.missed
      const amount = entry?.amount ?? 0
      // Allow for floating-point noise when adding fractional servings.
      let met = amount >= t.target || t.target - amount <= t.target * Number.EPSILON * 4
      if (!met && !missed && entry?.rest && a.plan.id === 'soft75' && t.id === 'workout') {
        const week = mondayOf(day)
        met = !rests.has(week)
        rests.add(week)
      }
      if (t.schedule.kind !== 'quota') {
        settle(t, day, met, missed)
        continue
      }
      // A quota belongs to its closing date. Its period starts on Day 1, not on a Monday.
      if (i % 7 === 0) {
        const block = {
          taskId: t.id,
          start: day,
          end: addDays(day, 6),
          days: 0,
          target: t.schedule.days,
          closed: false,
        }
        current.set(t.id, block)
        result.blocks.push(block)
      }
      const block = current.get(t.id)!
      // Missing the whole week is a separate fact from doing the activity on its last day.
      if (met) block.days++
      if (day === block.end) {
        block.closed = true
        const reached = block.days >= block.target
        settle(t, day, reached, missed && !reached)
      }
    }
  }
  result.review = !!result.firstReview
  result.restartDue = !!result.firstMiss
  result.won = result.finished && result.required > 0 && result.required === result.earned
  return result
}
