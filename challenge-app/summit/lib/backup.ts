import type { AppStateV2, ChallengeInstance, DayRecord, V1State } from './types.ts'
import { defById } from './challenges.ts'
import { isDayComplete, tasksSatisfiedCount } from './logic.ts'
export const photoKey = (id: string, date: string) => `${id}:${date}`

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

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false
  const date = new Date(value + 'T12:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function nonnegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function validTask(value: unknown): boolean {
  return record(value) &&
    (value.done === undefined || typeof value.done === 'boolean') &&
    (value.rest === undefined || typeof value.rest === 'boolean') &&
    (value.count === undefined || nonnegative(value.count))
}

function validState(value: unknown): value is AppStateV2 {
  if (!record(value) || value.version !== 2 || !record(value.instances) ||
    !Array.isArray(value.goals) || !record(value.counters)) return false
  const counters = value.counters
  if (!['tasksCompleted', 'daysCompleted', 'challengesFinished'].every(
    (key) => nonnegative(counters[key]) && Number.isSafeInteger(counters[key]),
  )) return false
  if (!Object.entries(value.instances).every(([id, inst]) => {
    if (!record(inst) || !id || inst.id !== id || typeof inst.defId !== 'string' ||
      !defById(inst.defId) || !validDate(inst.startDate) ||
      !['softMode', 'archived', 'finishCounted'].every((key) => typeof inst[key] === 'boolean') ||
      !record(inst.days)) return false
    return Object.entries(inst.days).every(([date, day]) => validDate(date) &&
      record(day) && Object.values(day).every(validTask))
  })) return false
  const ids = new Set<string>()
  return value.goals.every((goal) => {
    if (!record(goal) || typeof goal.id !== 'string' || !goal.id || ids.has(goal.id) ||
      typeof goal.name !== 'string' || typeof goal.emoji !== 'string' ||
      !validDate(goal.createdDate) || typeof goal.archived !== 'boolean' || !record(goal.days)) return false
    ids.add(goal.id)
    return Object.entries(goal.days).every(([date, checked]) => validDate(date) && checked === true)
  })
}

/** Detects the current backup format or the old 75 Hard app's format. Throws otherwise. */
export function parseBackup(text: string): ParsedBackup {
  const raw = JSON.parse(text) as Record<string, unknown>
  if (!raw || typeof raw !== 'object') throw new Error('not an object')

  if (raw.format === 'challenge-app-backup' && raw.version === 2) {
    if (!validState(raw.state) || !record(raw.photos) ||
      !Object.values(raw.photos).every((photo) => typeof photo === 'string' &&
        /^data:image\/(jpeg|png|webp|gif);base64,/.test(photo))) {
      throw new Error('corrupt v2 backup')
    }
    // Never spread arbitrary backup fields into the live store: action names
    // and ephemeral fields must remain owned by the application.
    const { version, instances, goals, counters } = raw.state
    return { kind: 'v2', state: { version, instances, goals, counters }, photos: raw.photos as Record<string, string> }
  }

  // v1: same validation the old app used for its own imports
  const v1 = raw as unknown as V1State
  const validStart = v1.startDate === null || validDate(v1.startDate)
  if (record(v1.days) && validStart && !('version' in raw) &&
    (v1.softMode === undefined || typeof v1.softMode === 'boolean') &&
    Object.entries(v1.days).every(([date, day]) => validDate(date) && record(day) &&
      (['diet', 'workout1', 'workout2', 'read', 'photoDone'] as const).every((key) => day[key] === undefined || typeof day[key] === 'boolean') &&
      (day.waterOz === undefined || nonnegative(day.waterOz)) &&
      (day.photo === undefined || day.photo === null || (typeof day.photo === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,/.test(day.photo))))) {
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
  // A repeated import must refer to the same old photos. Distinguish different files
  // with the same start date, including two edits exported on the same day.
  let a = 2166136261, b = 5381
  const serialized = JSON.stringify(v1)
  for (let i = 0; i < serialized.length; i++) {
    const char = serialized.charCodeAt(i)
    a = Math.imul(a ^ char, 16777619)
    b = Math.imul(b, 33) ^ char
  }
  const id = 'v1-' + v1.startDate + '-' + (a >>> 0).toString(16) + '-' + (b >>> 0).toString(16)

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
