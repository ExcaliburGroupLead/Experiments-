import type { AppStateV2, ChallengeInstance, DayRecord, V1State } from './types'
import { defById } from './challenges'
import { isDayComplete, tasksSatisfiedCount } from './logic'
import { photoKey } from './photoStore'

export interface BackupV2 {
  format: 'challenge-app-backup'
  version: 2
  exportedAt: string
  state: AppStateV2
  photos: Record<string, string>
}

export function buildBackup(state: AppStateV2, photos: Record<string, string>): BackupV2 {
  return {
    format: 'challenge-app-backup',
    version: 2,
    exportedAt: new Date().toISOString(),
    state,
    photos,
  }
}

export type ParsedBackup =
  | { kind: 'v2'; state: AppStateV2; photos: Record<string, string> }
  | { kind: 'v1'; v1: V1State }

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** Detects the current backup format or the old 75 Hard app's format. Throws otherwise. */
export function parseBackup(text: string): ParsedBackup {
  const raw = JSON.parse(text) as Record<string, unknown>
  if (!raw || typeof raw !== 'object') throw new Error('not an object')

  if (raw.format === 'challenge-app-backup' && raw.version === 2) {
    const state = raw.state as AppStateV2
    if (
      !state ||
      state.version !== 2 ||
      typeof state.instances !== 'object' ||
      !Array.isArray(state.goals) ||
      typeof state.counters !== 'object'
    ) {
      throw new Error('corrupt v2 backup')
    }
    const photos = (raw.photos && typeof raw.photos === 'object' ? raw.photos : {}) as Record<string, string>
    return { kind: 'v2', state, photos }
  }

  // v1: same validation the old app used for its own imports
  const v1 = raw as unknown as V1State
  const validStart = v1.startDate === null || (typeof v1.startDate === 'string' && DATE_RE.test(v1.startDate))
  if (typeof v1.days === 'object' && v1.days !== null && validStart && !('version' in raw)) {
    return { kind: 'v1', v1 }
  }

  throw new Error('unrecognized backup format')
}

export interface ConvertedV1 {
  instance: ChallengeInstance
  photos: Record<string, string>
  tasksCompleted: number
  daysCompleted: number
}

/** Map a v1 state into a hard75 ChallengeInstance (+ its photos and counter seeds). */
export function convertV1(v1: V1State): ConvertedV1 {
  if (!v1.startDate) throw new Error('v1 backup has no started challenge')
  const def = defById('hard75')!
  const id = crypto.randomUUID()

  const days: Record<string, DayRecord> = {}
  const photos: Record<string, string> = {}
  for (const [dateKey, rec] of Object.entries(v1.days)) {
    if (!DATE_RE.test(dateKey) || !rec || typeof rec !== 'object') continue
    const day: DayRecord = {}
    if (rec.diet) day.diet = { done: true }
    if (rec.workout1) day.workout1 = { done: true }
    if (rec.workout2) day.workout2 = { done: true }
    if (rec.read) day.read = { done: true }
    if (rec.photoDone) day.photo = { done: true }
    if (typeof rec.waterOz === 'number' && rec.waterOz > 0) day.water = { count: rec.waterOz }
    days[dateKey] = day
    if (typeof rec.photo === 'string' && rec.photo.startsWith('data:')) {
      photos[photoKey(id, dateKey)] = rec.photo
    }
  }

  const instance: ChallengeInstance = {
    id,
    defId: 'hard75',
    startDate: v1.startDate,
    softMode: !!v1.softMode,
    archived: false,
    finishCounted: false,
    days,
  }

  let tasksCompleted = 0
  let daysCompleted = 0
  for (const rec of Object.values(days)) {
    tasksCompleted += tasksSatisfiedCount(def, rec)
    if (isDayComplete(def, rec)) daysCompleted++
  }

  return { instance, photos, tasksCompleted, daysCompleted }
}
