// Persisted state shapes (v2). Kept in lib/ so pure logic can depend on them
// without importing the store.

export interface TaskState {
  done?: boolean
  count?: number
  /** recovery-day flag — only meaningful on a def's recovery task */
  rest?: boolean
}

export type DayRecord = Record<string /* taskId */, TaskState>

export interface ChallengeInstance {
  id: string
  defId: string
  startDate: string // 'YYYY-MM-DD', local
  softMode: boolean // escape hatch for failMode 'reset'
  archived: boolean
  /** RPG guard so a finished round is only counted once */
  finishCounted: boolean
  days: Record<string /* dateKey */, DayRecord>
}

export interface Goal {
  id: string
  name: string
  emoji: string
  createdDate: string
  archived: boolean
  days: Record<string /* dateKey */, true>
}

/** Silent lifetime counters — fuel for the future RPG layer, hidden in MVP. */
export interface Counters {
  tasksCompleted: number
  daysCompleted: number
  challengesFinished: number
}

export interface AppStateV2 {
  version: 2
  instances: Record<string, ChallengeInstance>
  goals: Goal[]
  counters: Counters
}

/** The old single-challenge app's backup/localStorage shape. */
export interface V1State {
  startDate: string | null
  softMode?: boolean
  days: Record<
    string,
    {
      diet?: boolean
      workout1?: boolean
      workout2?: boolean
      read?: boolean
      photoDone?: boolean
      waterOz?: number
      photo?: string | null
    }
  >
}

export function emptyState(): AppStateV2 {
  return {
    version: 2,
    instances: {},
    goals: [],
    counters: { tasksCompleted: 0, daysCompleted: 0, challengesFinished: 0 },
  }
}
