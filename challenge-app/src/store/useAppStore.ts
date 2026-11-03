import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { CATALOG, defById } from '../lib/challenges'
import type { AppStateV2, ChallengeInstance, Goal, TaskState, V1State } from '../lib/types'
import { emptyState } from '../lib/types'
import { todayKey } from '../lib/dates'
import { completedCount, isDayComplete, isFinished, restUsedInWeek } from '../lib/logic'
import { isTaskSatisfied } from '../lib/logic'
import { buildBackup, convertV1, parseBackup } from '../lib/backup'
import { allPhotos, photoKey, putPhoto, removePhotosFor, replaceAllPhotos } from '../lib/photoStore'
import { downscaleToDataUrl } from '../lib/image'

export type Route = { tab: 'today' | 'explore' | 'settings' } | { tab: 'challenge'; instanceId: string }

const STORAGE_KEY = 'challenges.v2'
const V1_KEY = 'seventyFiveHard.v1'

interface AppStore extends AppStateV2 {
  // ephemeral (not persisted)
  today: string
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

  addGoal: (name: string, emoji: string) => void
  updateGoal: (id: string, patch: Partial<Pick<Goal, 'name' | 'emoji'>>) => void
  deleteGoal: (id: string) => void
  toggleGoal: (id: string) => void

  importBackupText: (text: string, confirmReplace: (msg: string) => boolean) => { ok: boolean; msg: string }
  exportBackupBlob: () => Blob
  eraseAll: () => void
  reconcile: () => void
}

/* ------------------------------------------------------------------ */
/* One-time auto-migration from the old single-challenge app, run     */
/* before the store is created so hydration picks it up first paint.  */
/* Only possible when both apps shared an origin.                     */
/* ------------------------------------------------------------------ */
function migrateV1IfPresent() {
  try {
    if (localStorage.getItem(STORAGE_KEY)) return
    const raw = localStorage.getItem(V1_KEY)
    if (!raw) return
    const v1 = JSON.parse(raw) as V1State
    if (!v1 || typeof v1.days !== 'object' || !v1.startDate) return
    const conv = convertV1(v1)
    const state = emptyState()
    state.instances[conv.instance.id] = conv.instance
    state.counters.tasksCompleted = conv.tasksCompleted
    state.counters.daysCompleted = conv.daysCompleted
    if (!replaceAllPhotos({ ...allPhotos(), ...conv.photos })) return
    // zustand-persist envelope: { state, version }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, version: 2 }))
    localStorage.setItem(V1_KEY + '.migrated', raw)
    localStorage.removeItem(V1_KEY)
  } catch {
    // never block boot on migration
  }
}
migrateV1IfPresent()

/* ------------------------------------------------------------------ */

let toastSeq = 1

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => {
      /** Apply a mutation to today's TaskState for one task, with counter and
       *  celebration bookkeeping (before/after satisfaction diffs). */
      const mutateToday = (
        instanceId: string,
        taskId: string,
        fn: (prev: TaskState) => TaskState,
      ) => {
        const s = get()
        const inst = s.instances[instanceId]
        const def = inst && defById(inst.defId)
        if (!inst || !def) return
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
        })
      }

      // Preflight the persisted state before replacing photos. setItem is atomic
      // for one key; if the photo write fails, restore the previous envelope.
      const restore = (state: AppStateV2, photos: Record<string, string>): boolean => {
        const previous = localStorage.getItem(STORAGE_KEY)
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, version: 2 }))
        } catch {
          return false
        }
        if (!replaceAllPhotos(photos)) {
          if (previous === null) localStorage.removeItem(STORAGE_KEY)
          else localStorage.setItem(STORAGE_KEY, previous)
          return false
        }
        set({ ...state, route: { tab: 'today' }, celebrating: null })
        return true
      }

      return {
        ...emptyState(),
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
          const s = get()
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
          set({ instances: { ...s.instances, [inst.id]: inst }, route: { tab: 'today' } })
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
          const s = get()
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
          const s = get()
          const dataUrl = await downscaleToDataUrl(file)
          if (dataUrl === null) {
            mutateToday(instanceId, taskId, (prev) => ({ ...prev, done: true }))
            s.showToast('Could not read that image — marked done anyway')
            return
          }
          const stored = putPhoto(photoKey(instanceId, s.today), dataUrl)
          mutateToday(instanceId, taskId, (prev) => ({ ...prev, done: true }))
          if (!stored) s.showToast('Storage full — photo marked done, image not kept')
        },

        enableSoftMode: (instanceId) => {
          const s = get()
          const inst = s.instances[instanceId]
          if (!inst) return
          set({ instances: { ...s.instances, [instanceId]: { ...inst, softMode: true } } })
          s.showToast('Soft mode on. The purists are shaking their heads.')
        },

        restartInstance: (instanceId) => {
          const s = get()
          const inst = s.instances[instanceId]
          if (!inst) return
          removePhotosFor(instanceId)
          set({
            instances: {
              ...s.instances,
              [instanceId]: { ...inst, startDate: s.today, days: {}, finishCounted: false },
            },
          })
          s.showToast('Back to Day 1. Go get it.')
        },

        archiveInstance: (instanceId) => {
          const s = get()
          const inst = s.instances[instanceId]
          if (!inst) return
          set({
            instances: { ...s.instances, [instanceId]: { ...inst, archived: true } },
            route: { tab: 'today' },
          })
        },

        deleteInstance: (instanceId) => {
          const s = get()
          if (!s.instances[instanceId]) return
          const next = { ...s.instances }
          delete next[instanceId]
          removePhotosFor(instanceId)
          set({ instances: next, route: { tab: 'today' } })
        },

        addGoal: (name, emoji) => {
          const s = get()
          const trimmed = name.trim()
          if (!trimmed) return
          const goal: Goal = {
            id: crypto.randomUUID(),
            name: trimmed,
            emoji: emoji || '🎯',
            createdDate: s.today,
            archived: false,
            days: {},
          }
          set({ goals: [...s.goals, goal] })
        },

        updateGoal: (id, patch) => {
          const s = get()
          set({ goals: s.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) })
        },

        deleteGoal: (id) => {
          const s = get()
          set({ goals: s.goals.filter((g) => g.id !== id) })
        },

        toggleGoal: (id) => {
          const s = get()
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
          const s = get()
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
              return { ok: false, msg: 'Not enough storage to restore backup. Your progress was not replaced.' }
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
          const photos = allPhotos()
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
            return { ok: false, msg: 'Not enough storage to restore backup. Your progress was not replaced.' }
          }
          return { ok: true, msg: 'Old 75 Hard backup imported' }
        },

        exportBackupBlob: () => {
          const { version, instances, goals, counters } = get()
          return new Blob(
            [JSON.stringify(buildBackup({ version, instances, goals, counters }, allPhotos()), null, 2)],
            { type: 'application/json' },
          )
        },

        eraseAll: () => {
          replaceAllPhotos({})
          set({ ...emptyState(), route: { tab: 'today' }, celebrating: null })
        },

        reconcile: () => {
          const s = get()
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
    {
      name: STORAGE_KEY,
      version: 2,
      partialize: (s) => ({
        version: s.version,
        instances: s.instances,
        goals: s.goals,
        counters: s.counters,
      }),
    },
  ),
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
