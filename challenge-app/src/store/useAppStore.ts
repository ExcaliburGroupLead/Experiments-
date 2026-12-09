import { incomingPhotosReadable } from '../lib/incomingPhotos'
import { create } from 'zustand'
import { CATALOG, defById } from '../lib/challenges'
import type { AppStateV2, ChallengeInstance, Goal, TaskState } from '../lib/types'
import { emptyState } from '../lib/types'
import { todayKey } from '../lib/dates'
import { completedCount, isDayComplete, isFinished, restUsedInWeek } from '../lib/logic'
import { isTaskSatisfied } from '../lib/logic'
import { buildBackup, convertV1, parseBackup } from '../lib/backup'
import { allPhotos, photoKey } from '../lib/photoStore'
import { openStorage } from '../lib/storage'
import { createWriterLease, type StorageAccess } from '../lib/writerLock'
import { downscaleToDataUrl } from '../lib/image'

export type Route = { tab: 'today' | 'explore' | 'settings' } | { tab: 'challenge'; instanceId: string }


interface AppStore extends AppStateV2 {
  // ephemeral (not persisted)
  today: string
  storageRecovery: 'available' | 'partial' | 'unavailable'
  storageSaving: boolean
  storageError: string | null
  storageAccess: StorageAccess
  exportRecoveryBlob: () => Promise<Blob>
  route: Route
  toast: { id: number; msg: string } | null
  /** instanceId whose today just flipped to complete — confetti trigger */
  celebrating: string | null

  refreshToday: () => void
  navigate: (route: Route) => void
  showToast: (msg: string) => void
  clearCelebrating: () => void

  startChallenge: (defId: string) => Promise<void>
  toggleTask: (instanceId: string, taskId: string, displayedDate?: string) => Promise<void>
  bumpCounter: (instanceId: string, taskId: string, dir: 1 | -1, displayedDate?: string) => Promise<void>
  toggleRest: (instanceId: string, taskId: string, displayedDate?: string) => Promise<void>
  attachPhoto: (instanceId: string, taskId: string, file: File, displayedDate?: string) => Promise<void>
  enableSoftMode: (instanceId: string) => Promise<void>
  restartInstance: (instanceId: string) => Promise<void>
  archiveInstance: (instanceId: string) => Promise<void>
  deleteInstance: (instanceId: string) => Promise<void>

  addGoal: (name: string, emoji: string) => Promise<boolean>
  updateGoal: (id: string, patch: Partial<Pick<Goal, 'name' | 'emoji'>>) => Promise<boolean>
  deleteGoal: (id: string) => Promise<boolean>
  toggleGoal: (id: string, displayedDate?: string) => Promise<void>

  importBackupText: (text: string, confirmReplace: (msg: string) => boolean, isCurrent?: () => boolean) => Promise<{ ok: boolean; msg: string; announce?: boolean }>
  exportBackupBlob: () => Promise<Blob>
  eraseAll: () => Promise<boolean>
  reconcile: () => Promise<void>
}

let toastSeq = 1

export const useAppStore = create<AppStore>()(
    (rawSet, get) => {
      let storage: Awaited<ReturnType<typeof openStorage>> | undefined
      // Session-only intent tokens: ordinary checklist updates keep the same round.
      let replacementGeneration = 0
      const roundGenerations = new Map<string, number>()
      let generation = 0
      const lease = createWriterLease(() => {
        const currentGeneration = ++generation
        rawSet({ storageAccess: 'opening', storageError: 'Opening local storage. Please wait before making changes.' })
        void openStorage(lease).then((opened) => {
          if (currentGeneration !== generation) { opened.close(); return }
          storage?.close(); storage = opened
          rawSet({ ...opened.state, storageAccess: lease.access, storageError: opened.error, storageRecovery: opened.recoveryKind })
          if (lease.canWrite && !opened.error) void get().reconcile()
        })
      })
      const persisted = (s: AppStateV2): AppStateV2 => ({
        version: s.version, instances: s.instances, goals: s.goals, counters: s.counters,
      })
      const set = async (patch: Partial<AppStore>, photos?: Record<string, string>, replace = false): Promise<boolean> => {
        const current = get()
        const next = { ...current, ...patch }
        const dataChanged = ['instances', 'goals', 'counters', 'version'].some((key) => key in patch)
        if ((dataChanged || photos !== undefined) && (!storage || !await storage.commit(persisted(next), photos, replace))) {
          rawSet({ storageError: storage?.error ?? lease.message, toast: { id: toastSeq++, msg: storage?.error ?? lease.message ?? "Storage unavailable" } })
          return false
        }
        if (replace) replacementGeneration++
        for (const id of Object.keys(current.instances)) {
          if (!next.instances[id]) roundGenerations.set(id, (roundGenerations.get(id) ?? 0) + 1)
        }
        rawSet({ ...patch, ...(dataChanged ? { storageError: storage?.error ?? null, storageRecovery: storage?.recoveryKind ?? 'unavailable' } : {}) })
        return true
      }
      const readPhotos = () => {
        try { return allPhotos() } catch {
          storage?.block('Photos could not be read. No progress was changed. Export recovery data in Settings, then reload.')
          rawSet({ storageError: storage?.error ?? lease.message, toast: { id: toastSeq++, msg: storage?.error ?? lease.message ?? "Storage unavailable" } })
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
      const mutateToday = async (
        instanceId: string,
        taskId: string,
        fn: (prev: TaskState) => TaskState,
        photos?: Record<string, string>,
        intendedDate?: string,
      ) => {
        const s = currentState()
        const inst = s.instances[instanceId]
        const def = inst && defById(inst.defId)
        if (!inst || !def || inst.archived || s.today < inst.startDate || isFinished(def, inst, s.today)) return
        const task = def.tasks.find((t) => t.id === taskId)
        if (!task) return

        if (intendedDate !== undefined && intendedDate !== s.today) {
          s.showToast('Progress changed while saving the photo. Please add it again.')
          return
        }
        const dateKey = intendedDate ?? s.today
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

        return set({
          instances: { ...s.instances, [instanceId]: nextInst },
          counters: {
            ...s.counters,
            tasksCompleted: Math.max(0, s.counters.tasksCompleted + (Number(isSat) - Number(wasSat))),
            daysCompleted: Math.max(0, s.counters.daysCompleted + (Number(isDone) - Number(wasDone))),
          },
          ...(isDone && !wasDone ? { celebrating: instanceId } : {}),
        }, photos)
      }

      const restore = async (state: AppStateV2, photos: Record<string, string>, isCurrent: () => boolean) => {
        // Once this atomic write starts, finish it. Selection invalidation only
        // suppresses obsolete completion UI; it never interrupts a transaction.
        const saved = await set({ ...state, celebrating: null }, photos, true)
        const announce = saved && isCurrent()
        if (announce) rawSet({ route: { tab: 'today' } })
        return { saved, announce }
      }

      const actions: AppStore = {
        ...emptyState(),
        storageError: "Opening local storage. Please wait before making changes.",
        storageSaving: false,
        storageAccess: 'opening',
        exportRecoveryBlob: async () => {
          if (lease.access === 'opening' || lease.access === 'readonly') throw new Error('Close the editing tab and reload before exporting.')
          if (!storage) throw new Error("Storage is opening")
          return storage.recoveryBlob()
        },
        storageRecovery: 'unavailable',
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

        startChallenge: async (defId) => {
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
          if (!await set({ instances: { ...s.instances, [inst.id]: inst }, route: { tab: 'today' } })) return
          s.showToast(`${def.name} started — Day 1 is today`)
        },

        toggleTask: async (instanceId, taskId) => {
          await mutateToday(instanceId, taskId, (prev) => ({ ...prev, done: !prev.done }))
        },

        bumpCounter: async (instanceId, taskId, dir) => {
          const inst = get().instances[instanceId]
          const def = inst && defById(inst.defId)
          const task = def?.tasks.find((t) => t.id === taskId)
          if (!task || task.type !== 'counter') return
          await mutateToday(instanceId, taskId, (prev) => {
            const raw = (prev.count ?? 0) + dir * task.step
            const clamped = Math.min(task.target, Math.max(0, raw))
            return { ...prev, count: Math.round(clamped * 100) / 100 }
          })
        },

        toggleRest: async (instanceId, taskId) => {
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
          await mutateToday(instanceId, taskId, (prev) => ({ ...prev, rest: !prev.rest }))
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
          await mutateToday(instanceId, taskId, (prev) => ({ ...prev, done: true }),
            { ...photos, [photoKey(instanceId, s.today)]: dataUrl }, s.today)
        },

        enableSoftMode: async (instanceId) => {
          const s = currentState()
          const inst = s.instances[instanceId]
          if (!inst) return
          if (!await set({ instances: { ...s.instances, [instanceId]: { ...inst, softMode: true } } })) return
          s.showToast('Soft mode on. The purists are shaking their heads.')
        },

        restartInstance: async (instanceId) => {
          const s = currentState()
          const inst = s.instances[instanceId]
          if (!inst) return
          const currentPhotos = readPhotos()
          if (!currentPhotos) return
          const photos = Object.fromEntries(Object.entries(currentPhotos).filter(([key]) => !key.startsWith(instanceId + ':')))
          if (!await set({
            instances: {
              ...s.instances,
              [instanceId]: { ...inst, startDate: s.today, days: {}, finishCounted: false },
            },
          }, photos)) return
          roundGenerations.set(instanceId, (roundGenerations.get(instanceId) ?? 0) + 1)
          s.showToast('Back to Day 1. Go get it.')
        },

        archiveInstance: async (instanceId) => {
          const s = currentState()
          const inst = s.instances[instanceId]
          if (!inst) return
          await set({
            instances: { ...s.instances, [instanceId]: { ...inst, archived: true } },
            route: { tab: 'today' },
          })
        },

        deleteInstance: async (instanceId) => {
          const s = currentState()
          if (!s.instances[instanceId]) return
          const next = { ...s.instances }
          delete next[instanceId]
          const currentPhotos = readPhotos()
          if (!currentPhotos) return
          const photos = Object.fromEntries(Object.entries(currentPhotos).filter(([key]) => !key.startsWith(instanceId + ':')))
          await set({ instances: next, route: { tab: 'today' } }, photos)
        },

        addGoal: async (name, emoji) => {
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

        updateGoal: async (id, patch) => {
          const s = currentState()
          return set({ goals: s.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) })
        },

        deleteGoal: async (id) => {
          const s = currentState()
          return set({ goals: s.goals.filter((g) => g.id !== id) })
        },

        toggleGoal: async (id) => {
          const s = currentState()
          if (!s.goals.some((goal) => goal.id === id && !goal.archived && goal.createdDate <= s.today)) return
          await set({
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

        importBackupText: async (text, confirmReplace, isCurrent = () => true) => {
          const obsolete = { ok: false, msg: '' }
          if (!isCurrent()) return obsolete
          if (!lease.canWrite) return { ok: false, msg: lease.message! }
          const s = currentState()
          let parsed
          try {
            parsed = parseBackup(text)
          } catch {
            return { ok: false, msg: "That file isn't a recognized backup" }
          }

          const readable = await incomingPhotosReadable(parsed)
          if (!isCurrent()) return obsolete
          if (!readable) {
            return { ok: false, msg: 'A photo in this backup could not be read. No data was changed. Try a fresh backup or repair the image.' }
          }

          if (parsed.kind === 'v2') {
            if (!confirmReplace('Replace all challenges, goals and photos with this backup?')) {
              return { ok: false, msg: 'Import canceled' }
            }
            if (!isCurrent()) return obsolete
            const result = await restore(parsed.state, parsed.photos, isCurrent)
            if (!result.saved) {
              return { ok: false, msg: get().storageError ?? 'Backup could not be restored.' }
            }
            return { ok: true, msg: 'Backup restored', announce: result.announce }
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
          if (!isCurrent()) return obsolete
          const result = await restore(restored, { ...photos, ...conv.photos }, isCurrent)
          if (!result.saved) {
            return { ok: false, msg: get().storageError ?? 'Backup could not be restored.' }
          }
          return { ok: true, msg: 'Old 75 Hard backup imported', announce: result.announce }
        },

        exportBackupBlob: async () => {
          if (!lease.canWrite) throw new Error('This tab does not own storage access.')
          if (!storage?.canExportBackup) throw new Error('Active data could not be exported. Reload with a compatible app version.')
          const { version, instances, goals, counters } = get()
          return new Blob(
            [JSON.stringify(buildBackup({ version, instances, goals, counters }, allPhotos()), null, 2)],
            { type: 'application/json' },
          )
        },

        eraseAll: async () => {
          const saved = await set({ ...emptyState(), route: { tab: 'today' }, celebrating: null }, {}, true)
          return saved && !storage?.error
        },

        reconcile: async () => {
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
            await set({
              instances,
              counters: { ...s.counters, challengesFinished: s.counters.challengesFinished + finished },
            })
          }
        },
      }
      let tail: Promise<unknown> = Promise.resolve()
      let pending = 0
      const durable = ['startChallenge', 'toggleTask', 'bumpCounter', 'toggleRest', 'attachPhoto', 'enableSoftMode', 'restartInstance', 'archiveInstance', 'deleteInstance', 'addGoal', 'updateGoal', 'deleteGoal', 'toggleGoal', 'importBackupText', 'eraseAll', 'reconcile', 'exportBackupBlob', 'exportRecoveryBlob'] as const
      for (const name of durable) {
        const action = actions[name] as (...args: unknown[]) => unknown
        const queued = (...args: unknown[]) => {
          // Capture intent at invocation, before waiting for prior writes. IDs and
          // start dates can be reused by restart/import; object identity changes
          // on normal checklist writes, so neither identifies a round reliably.
          const id = args[0] as string
          const dateIndex = ({ toggleTask: 2, toggleRest: 2, bumpCounter: 3, attachPhoto: 3, toggleGoal: 1 } as Record<string, number>)[name]
          const goalAction = name === 'toggleGoal'
          const exists = () => goalAction ? get().goals.some(g => g.id === id && !g.archived) : !!get().instances[id]
          const intent = dateIndex !== undefined ? {
            day: (args[dateIndex] as string | undefined) ?? todayKey(), instance: exists(),
            round: roundGenerations.get(id) ?? 0,
            replacement: replacementGeneration, hydration: generation,
          } : null
          const writing = !name.startsWith('export')
          if (writing) { pending++; rawSet({ storageSaving: true }) }
          const result = tail.then(() => {
            if (intent && (!intent.instance || todayKey() !== intent.day ||
              !exists() || (!goalAction && (roundGenerations.get(id) ?? 0) !== intent.round) ||
              replacementGeneration !== intent.replacement || generation !== intent.hydration)) {
              get().showToast(name === 'attachPhoto'
                ? 'Progress changed while waiting to save the photo. Refresh today and add it again.'
                : 'Progress changed before this daily update was saved. Refresh today and try again.')
              return
            }
            return action(...args)
          }).finally(() => {
            if (writing && --pending === 0) rawSet({ storageSaving: false })
          })
          tail = result.catch(() => undefined)
          return result
        }
        Object.assign(actions, { [name]: queued })
      }
      return actions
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
