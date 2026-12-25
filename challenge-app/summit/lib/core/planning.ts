import { promote } from './archive.ts'
import { emptyPlanner, eligibleMinuteHabit, setBreak, type Planner } from './planner.ts'
import type { Vision } from './vision.ts'
import { deletePage, updatePage, type Page } from './notebook.ts'
import { scheduled, rounded, type State } from '../model.ts'

export function savePlanner(s: State, planner: Planner): State {
  if (planner === s.planner) return s
  const prior = new Map(s.planner?.sessions.map((x) => [x.id, x]) ?? [])
  const next = promote(s)
  let habits = s.habits
  for (const session of planner.sessions) {
    const old = prior.get(session.id)
    if (old) {
      if (
        old.minutes !== session.minutes ||
        old.day !== session.day ||
        old.habitId !== session.habitId ||
        old.taskId !== session.taskId
      )
        throw Error('A saved focus session changed. Reopen the planner.')
      prior.delete(session.id)
      continue
    }
    if (!session.habitId) continue
    const h = habits.find((h) => h.id === session.habitId)
    if (!h || !eligibleMinuteHabit(h, session.day, planner))
      throw Error('The selected habit is unavailable on this day.')
    // Completed sessions credit the ordinary daily counter once. The user can
    // still correct this daily total. The original timer history stays intact.
    habits = habits.map((v) =>
      v !== h
        ? v
        : { ...h, logs: { ...h.logs, [session.day]: rounded((h.logs[session.day] ?? 0) + session.minutes) } },
    )
  }
  if (prior.size) throw Error('Reopen the planner to see your latest focus records.')
  return { ...next, habits, planner }
}
export function saveVision(s: State, vision: Vision): State {
  return { ...promote(s), vision }
}
export function writePage(s: State, page: Page, now: string): State {
  return { ...promote(s), pages: updatePage(s.pages ?? [], page, now) }
}
export function removePage(s: State, page: Page): State {
  return { ...s, pages: deletePage(s.pages ?? [], page) }
}
export function changeBreak(s: State, id: string, d: string, on: boolean, now: string): State {
  const h = s.habits.find((x) => x.id === id)
  if (!h || h.archived || h.kind === 'total' || (on && (!scheduled(h, d) || h.logs[d] > 0)))
    throw Error('Choose a scheduled personal habit with no entry.')
  return savePlanner(s, setBreak(s.planner ?? emptyPlanner(), id, d, on, now))
}
export function milestones(s: State, id: string) {
  const tasks = s.planner?.tasks.filter((t) => t.goalId === id) ?? []
  const done = tasks.filter((t) => t.done).length
  const next = tasks.filter((t) => !t.done).sort((a, b) => a.day.localeCompare(b.day))[0]
  return { done, count: tasks.length, next }
}
export function plannerCsv(s: State): string[][] {
  const p = s.planner
  if (!p) return []
  const titles = new Map(p.tasks.map((t) => [t.id, t.title]))
  return [
    ...p.tasks.map((t) => [
      t.day,
      'Task',
      t.title,
      String(Number(t.done)),
      'check',
      '1',
      t.done ? 'Done' : 'Open',
    ]),
    ...p.sessions.map((x) => [
      x.day,
      'Focus',
      titles.get(x.taskId) ?? 'Focus',
      String(x.minutes),
      'min',
      '',
      'Logged',
    ]),
    ...p.breaks.map((b) => [
      b.day,
      'Personal',
      s.habits.find((h) => h.id === b.habitId)?.title ?? 'Habit',
      '',
      '',
      '',
      'Planned rest',
    ]),
  ]
}
