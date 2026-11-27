import type { ChallengeDef } from './challenges'
import type { ChallengeInstance } from './types'
import { prettyDate } from './dates'
import { isFinished } from './logic'

// Use the complete immutable ID: truncated IDs can collide, and ordinal labels
// can change when another run is removed. No stored identity/schema changes.
export function runLabel(def: ChallengeDef, inst: ChallengeInstance, today: string): string {
  const status = inst.archived ? 'Archived' : isFinished(def, inst, today) ? 'Finished' : 'Active'
  const date = prettyDate(inst.startDate, { year: 'numeric', month: 'short', day: 'numeric' })
  return `${def.name} · Started ${date} · ${status} · Run ${inst.id}`
}

export const RESTART_CONFIRMATION = 'Restart from Day 1 and clear this run’s log and photos? Archive instead to keep its history.'
