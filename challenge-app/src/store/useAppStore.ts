import { create } from 'zustand'
import { CATALOG, defById } from '../lib/challenges'
import type { AppStateV2, ChallengeInstance, Goal, TaskState } from '../lib/types'
import { emptyState } from '../lib/types'
import { todayKey } from '../lib/dates'
import { completedCount, isDayComplete, isFinished, restUsedInWeek } from '../lib/logic'
import { isTaskSatisfied } from '../lib/logic'
import { buildBackup, convertV1, parseBackup } from '../lib/backup'
import { allPhotos, photoKey } from '../lib/photoStore'
import { openStorage, STATE_KEY, PHOTO_KEY, JOURNAL_KEY, LEGACY_KEY } from '../lib/storage'
import { createWriterLease, type StorageAccess } from '../lib/writerLock'
import { downscaleToDataUrl } from '../lib/image'

export type Route = { tab: 'today' | 'explore' | 'settings' } | { tab: 'challenge'; instanceId: string }

const STORAGE_KEY = 'challenges.v2'
const V1_KEY = LEGACY_KEY

interface AppStore extends AppStateV2 {
  // ephemeral (not persisted)
  today: string
  storageError: string | null
  storageAccess: StorageAccess
  exportRecoveryBlob: () => Blob
  route: Route
  toast: { id: number; msg: string } | null
  /** instanceId whose today just flipped to complete — confetti trigger */
  celebrating: string | null

  refreshToday: () => void
  navigate: (route: Route) => void
  showToast: (msg: string) => void
  clearCelebrating: () => void

  startChallenge: (defId: string) => void
  toggleTask: (instanceId: string, taskId: string) => void
  bumpCounter: (instanceId: string, taskId: string, dir: 1 | -1) => void
  toggleRest: (instanceId: string, taskId: string) => void
  attachPhoto: (instanceId: string, taskId: string, file: File) => Promise<void>
  enableSoftMode: (instanceId: string) => void
  restartInstance: (instanceId: string) => void
  archiveInstance: (instanceId: string) => void
  deleteInstance: (instanceId: string) => void

  addGoal: (name: string, emoji: string) => boolean
  updateGoal: (id: string, patch: Partial<Pick<Goal, 'name' | 'emoji'>>) => boolean
  deleteGoal: (id: string) => boolean
  toggleGoal: (id: string) => void

  importBackupText: (text: string, confirmReplace: (msg: string) => boolean) => { ok: boolean; msg: string }
  exportBackupBlob: () => Blob
  eraseAll: () => boolean
  reconcile: () => void
}

/* ------------------------------------------------------------------ */
/* Migration runs only while holding the writer lease. The source remains */
/* intact until both v2 storage and the legacy archive are durable.       */
/* ------------------------------------------------------------------ */
function migrateV1IfPresent(storage: ReturnType<typeof openStorage>): string | null {
  if (storage.error) return null
  try {
    if (localStorage.getItem(STORAGE_KEY)) return null
    const raw = localStorage.getItem(V1_KEY)
    if (!raw) return null
    const parsed = parseBackup(raw)
    if (parsed.kind !== 'v1') throw new Error('Invalid legacy state')
    if (!parsed.v1.startDate) return null
    const conv = convertV1(parsed.v1)
    const state = emptyState()
    state.instances[conv.instance.id] = conv.instance
    state.counters.tasksCompleted = conv.tasksCompleted
    state.counters.daysCompleted = conv.daysCompleted
    if (!storage.commit(state, { ...allPhotos(), ...conv.photos })) return null
    try {
      localStorage.setItem(V1_KEY + '.migrated', raw)
      localStorage.removeItem(V1_KEY)
    } catch {
      return 'Progress migrated. The original legacy data was retained because its archive could not be finalized.'
    }
  } catch {
    storage.block('Legacy progress could not be migrated. It has been preserved. Export recovery data in Settings before importing a backup.')
  }
  return null
}

/* ------------------------------------------------------------------ */

let toastSeq = 1

export const useAppStore = create<AppStore>()(
    (rawSet, get) => {
      const lease = createWriterLease(() => {
        // The lease may be acquired after another tab has finished writing.
        // Hydrate again under ownership before allowing any mutation/migration.
        storage = openStorage(lease)
        const notice = lease.canWrite ? migrateV1IfPresent(storage) : null
        rawSet({ ...storage.state, storageAccess: lease.access, storageError: storage.error,
          ...(notice ? { toast: { id: toastSeq++, msg: notice } } : {}) })
        if (lease.canWrite && !storage.error) get().reconcile()
      })
      let storage = openStorage(lease)
      const persisted = (s: AppStateV2): AppStateV2 => ({
        version: s.version, instances: s.instances, goals: s.goals, counters: s.counters,
      })
      const set = (patch: Partial<AppStore>, photos?: Record<string, string>, replace = false): boolean => {
        const current = get()
        const next = { ...current, ...patch }
        const dataChanged = ['instances', 'goals', 'counters', 'version'].some((key) => key in patch)
        if ((dataChanged || photos !== undefined) && !storage.commit(persisted(next), photos, replace)) {
          rawSet({ storageError: storage.error, toast: { id: toastSeq++, msg: storage.error! } })
          return false
        }
        rawSet({ ...patch, ...(dataChanged ? { storageError: null } : {}) })
        return true
      }
      window.addEventListener('storage', (event) => {
        if ([STATE_KEY, PHOTO_KEY, JOURNAL_KEY, null].includes(event.key) && storage.changed()) {
          rawSet({ storageError: 'Progress changed in another tab. Reload this tab before making changes.' })
        }
      })
      const readPhotos = () => {
        try { return allPhotos() } catch {
          storage.block('Photos could not be read. No progress was changed. Export recovery data in Settings, then reload.')
          rawSet({ storageError: storage.error, toast: { id: toastSeq++, msg: storage.error! } })
          return null
        }
      }
      const currentState = () => {
        const now = todayKey()
        if (get().today !== now) rawSet({ today: now })
        return get()
      }
      /** Apply a mutation to today's TaskState for one task, with counter and
       *  celebration bookkeeping (before/after satisfaction diffs). */
      const mutateToday = (
        instanceId: string,
        taskId: string,
        fn: (prev: TaskState) => TaskState,
        photos?: Record<string, string>,
      ) => {
        const s = currentState()
        const inst = s.instances[instanceId]
        const def = inst && defById(inst.defId)
        if (!inst || !def || inst.archived || s.today < inst.startDate || isFinished(def, inst, s.today)) return
        const task = def.tasks.find((t) => t.id === taskId)
        if (!task) return

        const dateKey = s.today
        const prevRec = inst.days[dateKey] ?? {}
        const prevTs = prevRec[taskId] ?? {}
        const nextTs = fn(prevTs)
        const nextRec = { ...prevRec, [taskId]: nextTs }

        const wasSat = isTaskSatisfied(def, task, prevTs)
        const isSat = isTaskSatisfied(def, task, nextTs)
        const wasDone = isDayComplete(def, prevRec)
        const isDone = isDayComplete(def, nextRec)

        const nextInst: ChallengeInstance = {
          ...inst,
          days: { ...inst.days, [dateKey]: nextRec },
        }

        set({
          instances: { ...s.instances, [instanceId]: nextInst },
          counters: {
            ...s.counters,
            tasksCompleted: Math.max(0, s.counters.tasksCompleted + (Number(isSat) - Number(wasSat))),
            daysCompleted: Math.max(0, s.counters.daysCompleted + (Number(isDone) - Number(wasDone))),
          },
          ...(isDone && !wasDone ? { celebrating: instanceId } : {}),
        }, photos)
      }

      const restore = (state: AppStateV2, photos: Record<string, string>): boolean =>
        set({ ...state, route: { tab: 'today' }, celebrating: null }, photos, true)

      return {
        ...storage.state,
        storageError: storage.error,
        storageAccess: lease.access,
        exportRecoveryBlob: () => {
          if (lease.access === 'opening' || lease.access === 'readonly') throw new Error('Close the editing tab and reload before exporting.')
          return storage.recoveryBlob()
        },
        today: todayKey(),
        route: { tab: 'today' } as Route,
        toast: null,
        celebrating: null,

        refreshToday: () => {
          const now = todayKey()
          if (now !== get().today) set({ today: now })
          get().reconcile()
        },
        navigate: (route) => set({ route }),
        showToast: (msg) => set({ toast: { id: toastSeq++, msg } }),
        clearCelebrating: () => set({ celebrating: null }),

        startChallenge: (defId) => {
          const s = currentState()
          const def = defById(defId)
          if (!def) return
          const existing = Object.values(s.instances).find((i) => i.defId === defId && !i.archived)
          if (existing) {
            s.showToast(`${def.name} is already in progress`)
            return
          }
          const inst: ChallengeInstance = {
            id: crypto.randomUUID(),
            defId,
            startDate: s.today,
            softMode: false,
            archived: false,
            finishCounted: false,
            days: {},
          }
          if (!set({ instances: { ...s.instances, [inst.id]: inst }, route: { tab: 'today' } })) return
          s.showToast(`${def.name} started — Day 1 is today`)
        },

        toggleTask: (instanceId, taskId) =>
          mutateToday(instanceId, taskId, (prev) => ({ ...prev, done: !prev.done })),

        bumpCounter: (instanceId, taskId, dir) => {
          const inst = get().instances[instanceId]
          const def = inst && defById(inst.defId)
          const task = def?.tasks.find((t) => t.id === taskId)
          if (!task || task.type !== 'counter') return
          mutateToday(instanceId, taskId, (prev) => {
            const raw = (prev.count ?? 0) + dir * task.step
            const clamped = Math.min(task.target, Math.max(0, raw))
            return { ...prev, count: Math.round(clamped * 100) / 100 }
          })
        },

        toggleRest: (instanceId, taskId) => {
          const s = currentState()
          const inst = s.instances[instanceId]
          const def = inst && defById(inst.defId)
          if (!inst || !def || def.recovery?.taskId !== taskId) return
          const current = inst.days[s.today]?.[taskId]?.rest
          if (!current) {
            const used = restUsedInWeek(inst, taskId, s.today)
            if (used && used !== s.today) {
              s.showToast('Rest day already used this week')
              return
            }
          }
          mutateToday(instanceId, taskId, (prev) => ({ ...prev, rest: !prev.rest }))
        },

        attachPhoto: async (instanceId, taskId, file) => {
          const s = currentState()
          const original = s.instances[instanceId]
          const task = original && defById(original.defId)?.tasks.find((t) => t.id === taskId)
          if (!original || task?.type !== 'photo') return
          const dataUrl = await downscaleToDataUrl(file)
          const current = get()
          // A restart, import, delete, or day rollover invalidates an upload
          // started against a different run/day. Never attach it to a new day.
          if (todayKey() !== s.today || current.today !== s.today || current.instances[instanceId] !== original) {
            current.showToast('Progress changed while reading the photo. Please add it again.')
            return
          }
          if (dataUrl === null) {
            current.showToast('Could not read that image. Please try another photo.')
            return
          }
          const photos = readPhotos()
          if (!photos) return
          mutateToday(instanceId, taskId, (prev) => ({ ...prev, done: true }),
            { ...photos, [photoKey(instanceId, s.today)]: dataUrl })
        },

        enableSoftMode: (instanceId) => {
          const s = currentState()
          const inst = s.instances[instanceId]
          if (!inst) return
          if (!set({ instances: { ...s.instances, [instanceId]: { ...inst, softMode: true } } })) return
          s.showToast('Soft mode on. The purists are shaking their heads.')
        },

        restartInstance: (instanceId) => {
          const s = currentState()
          const inst = s.instances[instanceId]
          if (!inst) return
          const currentPhotos = readPhotos()
          if (!currentPhotos) return
          const photos = Object.fromEntries(Object.entries(currentPhotos).filter(([key]) => !key.startsWith(instanceId + ':')))
          if (!set({
            instances: {
              ...s.instances,
              [instanceId]: { ...inst, startDate: s.today, days: {}, finishCounted: false },
            },
          }, photos)) return
          s.showToast('Back to Day 1. Go get it.')
        },

        archiveInstance: (instanceId) => {
          const s = currentState()
          const inst = s.instances[instanceId]
          if (!inst) return
          set({
            instances: { ...s.instances, [instanceId]: { ...inst, archived: true } },
            route: { tab: 'today' },
          })
        },

        deleteInstance: (instanceId) => {
          const s = currentState()
          if (!s.instances[instanceId]) return
          const next = { ...s.instances }
          delete next[instanceId]
          const currentPhotos = readPhotos()
          if (!currentPhotos) return
          const photos = Object.fromEntries(Object.entries(currentPhotos).filter(([key]) => !key.startsWith(instanceId + ':')))
          set({ instances: next, route: { tab: 'today' } }, photos)
        },

        addGoal: (name, emoji) => {
          const s = currentState()
          const trimmed = name.trim()
          if (!trimmed) return false
          const goal: Goal = {
            id: crypto.randomUUID(),
            name: trimmed,
            emoji: emoji || '🎯',
            createdDate: s.today,
            archived: false,
            days: {},
          }
          return set({ goals: [...s.goals, goal] })
        },

        updateGoal: (id, patch) => {
          const s = currentState()
          return set({ goals: s.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) })
        },

        deleteGoal: (id) => {
          const s = currentState()
          return set({ goals: s.goals.filter((g) => g.id !== id) })
        },

        toggleGoal: (id) => {
          const s = currentState()
          if (!s.goals.some((goal) => goal.id === id && !goal.archived)) return
          set({
            goals: s.goals.map((g) => {
              if (g.id !== id) return g
              const days = { ...g.days }
              const checking = !days[s.today]
              if (checking) days[s.today] = true
              else delete days[s.today]
              return { ...g, days }
            }),
            counters: {
              ...s.counters,
              tasksCompleted: Math.max(
                0,
                s.counters.tasksCompleted + (s.goals.find((g) => g.id === id)?.days[s.today] ? -1 : 1),
              ),
            },
          })
        },

        importBackupText: (text, confirmReplace) => {
          if (!lease.canWrite) return { ok: false, msg: lease.message! }
          const s = currentState()
          let parsed
          try {
            parsed = parseBackup(text)
          } catch {
            return { ok: false, msg: "That file isn't a recognized backup" }
          }

          if (parsed.kind === 'v2') {
            if (!confirmReplace('Replace all challenges, goals and photos with this backup?')) {
              return { ok: false, msg: 'Import canceled' }
            }
            if (!restore(parsed.state, parsed.photos)) {
              return { ok: false, msg: get().storageError ?? 'Backup could not be restored.' }
            }
            return { ok: true, msg: 'Backup restored' }
          }

          // v1 → becomes/replaces the active 75 Hard instance
          let conv
          try {
            conv = convertV1(parsed.v1)
          } catch {
            return { ok: false, msg: 'That backup has no started challenge in it' }
          }
          const existing = Object.values(s.instances).find((i) => i.defId === 'hard75' && !i.archived)
          if (existing) {
            if (!confirmReplace('Replace your current 75 Hard progress with the imported backup?')) {
              return { ok: false, msg: 'Import canceled' }
            }
          }
          const instances = { ...s.instances }
          if (existing) delete instances[existing.id]
          instances[conv.instance.id] = conv.instance
          const photos = readPhotos()
          if (!photos) return { ok: false, msg: get().storageError! }
          if (existing) {
            for (const key of Object.keys(photos)) {
              if (key.startsWith(existing.id + ':')) delete photos[key]
            }
          }
          const restored: AppStateV2 = {
            version: 2,
            instances,
            goals: s.goals,
            counters: {
              ...s.counters,
              tasksCompleted: s.counters.tasksCompleted + conv.tasksCompleted,
              daysCompleted: s.counters.daysCompleted + conv.daysCompleted,
            },
          }
          if (!restore(restored, { ...photos, ...conv.photos })) {
            return { ok: false, msg: get().storageError ?? 'Backup could not be restored.' }
          }
          return { ok: true, msg: 'Old 75 Hard backup imported' }
        },

        exportBackupBlob: () => {
          if (!lease.canWrite) throw new Error('This tab does not own storage access.')
          const { version, instances, goals, counters } = get()
          return new Blob(
            [JSON.stringify(buildBackup({ version, instances, goals, counters }, allPhotos()), null, 2)],
            { type: 'application/json' },
          )
        },

        eraseAll: () => {
          return set({ ...emptyState(), route: { tab: 'today' }, celebrating: null }, {}, true)
        },

        reconcile: () => {
          const s = currentState()
          let finished = 0
          const instances = { ...s.instances }
          for (const inst of Object.values(s.instances)) {
            const def = defById(inst.defId)
            if (!def || inst.finishCounted) continue
            if (isFinished(def, inst, s.today) && completedCount(def, inst, s.today) === def.durationDays) {
              instances[inst.id] = { ...inst, finishCounted: true }
              finished++
            }
          }
          if (finished > 0) {
            set({
              instances,
              counters: { ...s.counters, challengesFinished: s.counters.challengesFinished + finished },
            })
          }
        },
      }
    },
)

/** Active (non-archived) instances in catalog order, then by start date. */
export function activeInstances(instances: Record<string, ChallengeInstance>): ChallengeInstance[] {
  const order = new Map(CATALOG.map((d, i) => [d.id, i]))
  return Object.values(instances)
    .filter((i) => !i.archived)
    .sort(
      (a, b) =>
        (order.get(a.defId) ?? 99) - (order.get(b.defId) ?? 99) ||
        (a.startDate < b.startDate ? -1 : 1),
    )
}
