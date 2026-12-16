import type { DayTask } from './core/planner.ts'

type TimedTask = Pick<DayTask, 'id' | 'day' | 'time' | 'done'>
type LocalAlerts = {
  pending: () => Promise<string[]>
  cancel: (identifier: string) => Promise<void>
  requestAccess: () => Promise<boolean>
  schedule: (alert: {
    identifier: string
    date: Date
    content: { title: string; body: string }
  }) => Promise<void>
}

// The OS owns the opt-in. Never save it in the planner or transfer it with a backup.
// Dates are wall times on this phone. Reject skipped times during daylight saving changes.
export function reminderKey(task: TimedTask) {
  if (task.done || !task.time) return
  const date = new Date(task.day + 'T' + task.time + ':00')
  const [hour, minute] = task.time.split(':').map(Number)
  if (
    date.getHours() !== hour ||
    date.getMinutes() !== minute ||
    date.getDate() !== Number(task.day.slice(-2))
  )
    return
  return task.id + '.' + date.getTime()
}
export const dueTime = (key: string) => Number(key.slice(key.lastIndexOf('.') + 1))

// Planner IDs contain only letters, digits, underscores and hyphens.
export const reminderKeys = (tasks?: readonly TimedTask[]) =>
  (tasks ?? []).map(reminderKey).filter(Boolean).join('|')

export function taskReminders(native: LocalAlerts, sandbox: boolean, now = Date.now) {
  const prefix = sandbox ? 'summit.planner.preview.' : 'summit.planner.device.'
  let desired = new Set<string>()
  const current = (key: string) => desired.has(key) && dueTime(key) > now()
  const listeners = new Set<() => void>()
  let snapshot = { ready: false, unavailable: false, active: new Set<string>() }
  function publish(active: Set<string>, unavailable = false) {
    snapshot = { ready: true, active, unavailable }
    listeners.forEach((notify) => notify())
  }

  // Keep reads, explicit changes and cancellation in order, even across a permission prompt.
  let last = Promise.resolve()
  function enqueue<T>(action: () => Promise<T>) {
    const next = last.then(action)
    last = next.then(
      () => {},
      () => {},
    )
    return next
  }

  function reconcile(keys: string) {
    desired = new Set(keys ? keys.split('|') : [])
    return enqueue(async () => {
      const active = new Set<string>()
      let failed = false
      let unavailable = false
      let pending: string[]
      try {
        pending = await native.pending()
      } catch {
        // The scheduler may still accept a cancellation for a known identifier.
        unavailable = true
        pending = [...snapshot.active].map((key) => prefix + key)
      }
      for (const id of pending) {
        if (!id.startsWith(prefix)) continue
        const key = id.slice(prefix.length)
        if (current(key)) active.add(key)
        else {
          try {
            await native.cancel(id)
          } catch {
            failed = true
          }
        }
      }
      publish(active, unavailable)
      return { failed }
    })
  }

  function change(key: string, on: boolean) {
    return enqueue(async () => {
      if (!current(key)) return 'expired'
      if (snapshot.active.has(key) === on) return 'ok'
      const identifier = prefix + key
      if (on) {
        if (!(await native.requestAccess())) return 'denied'
        if (!current(key)) return 'expired'
        await native.schedule({
          identifier,
          content: { title: 'Summit', body: 'A task in your daily plan is due.' },
          date: new Date(dueTime(key)),
        })
      } else await native.cancel(identifier)
      const next = new Set(snapshot.active)
      if (on) next.add(key)
      else next.delete(key)
      publish(next)
      return 'ok'
    })
  }

  return {
    reconcile,
    change,
    read: () => snapshot,
    subscribe(notify: () => void) {
      listeners.add(notify)
      return () => {
        listeners.delete(notify)
      }
    },
  }
}
