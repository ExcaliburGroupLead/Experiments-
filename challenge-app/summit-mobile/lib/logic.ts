import type { ChallengeDef, TaskDef } from './challenges.ts'
import type { ChallengeInstance, DayRecord, Goal, TaskState } from './types.ts'
import { addDays, dayNumFor, keyForDayNum, mondayOf } from './dates.ts'

export function isTaskSatisfied(def: ChallengeDef, task: TaskDef, ts: TaskState | undefined): boolean {
  if (task.type === 'counter') return (ts?.count ?? 0) >= task.target
  const rested = def.recovery?.taskId === task.id && !!ts?.rest
  return !!ts?.done || rested
}

export function isDayComplete(def: ChallengeDef, rec: DayRecord | undefined): boolean {
  return def.tasks.every((t) => isTaskSatisfied(def, t, rec?.[t.id]))
}

export function tasksSatisfiedCount(def: ChallengeDef, rec: DayRecord | undefined): number {
  return def.tasks.filter((t) => isTaskSatisfied(def, t, rec?.[t.id])).length
}

export function dayNum(inst: ChallengeInstance, today: string): number {
  return dayNumFor(inst.startDate, today)
}

export function isFinished(def: ChallengeDef, inst: ChallengeInstance, today: string): boolean {
  return dayNum(inst, today) > def.durationDays
}

/** Smallest day number in [1, min(dayNum-1, duration)] that is incomplete. */
export function firstFailDay(def: ChallengeDef, inst: ChallengeInstance, today: string): number | null {
  const upto = Math.min(dayNum(inst, today) - 1, def.durationDays)
  for (let n = 1; n <= upto; n++) {
    if (!isDayComplete(def, inst.days[keyForDayNum(inst.startDate, n)])) return n
  }
  return null
}

export function completedCount(def: ChallengeDef, inst: ChallengeInstance, today: string): number {
  const upto = Math.min(dayNum(inst, today), def.durationDays)
  let c = 0
  for (let n = 1; n <= upto; n++) {
    if (isDayComplete(def, inst.days[keyForDayNum(inst.startDate, n)])) c++
  }
  return c
}

/** Consecutive complete days ending at today; an in-progress today doesn't break it. */
export function challengeStreak(def: ChallengeDef, inst: ChallengeInstance, today: string): number {
  let s = 0
  const from = Math.min(dayNum(inst, today), def.durationDays)
  for (let n = from; n >= 1; n--) {
    if (isDayComplete(def, inst.days[keyForDayNum(inst.startDate, n)])) s++
    else if (n === from && n === dayNum(inst, today)) continue
    else break
  }
  return s
}

/** DateKey of the rest day already used in the Mon–Sun week containing `refKey`, or null. */
export function restUsedInWeek(inst: ChallengeInstance, recoveryTaskId: string, refKey: string): string | null {
  const week = mondayOf(refKey)
  for (const [key, rec] of Object.entries(inst.days)) {
    if ((key < inst.startDate) === (refKey < inst.startDate) && rec[recoveryTaskId]?.rest && mondayOf(key) === week) return key
  }
  return null
}

/** Consecutive checked days ending at today (or yesterday if today unchecked). */
export function goalStreak(goal: Goal, today: string): number {
  let key = goal.days[today] ? today : addDays(today, -1)
  let s = 0
  while (goal.days[key] && key >= goal.createdDate && s < 5000) {
    s++
    key = addDays(key, -1)
  }
  return s
}
