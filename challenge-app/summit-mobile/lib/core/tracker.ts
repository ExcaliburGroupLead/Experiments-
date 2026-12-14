import { addDays, dayNumFor } from '../dates.ts'
import { uid, validate, label, fmt, type State } from '../model.ts'
import { promote } from './archive.ts'
import { parseAttempt, type Attempt, type Task } from './plan.ts'
import { score, type Evidence } from './score.ts'
import {
  accepts,
  eligible,
  key,
  matches,
  isSession,
  type Book,
  type Activity,
  type Target,
} from './activity.ts'

export function startPlan(s: State, input: Attempt): State {
  const next = promote(s),
    a = parseAttempt(input)
  return validate({ ...next, challenges: { ...next.challenges, attempts: [a, ...next.challenges.attempts] } })
}
const lookup = (b: Book, t: Target, d: string) =>
  b.activities.find((e) => e.day === d && e.tasks.some((x) => key(x) === key(t)))
export function evidence(b: Book, id: string): Evidence[] {
  const out: Evidence[] = []
  for (const e of b.activities) {
    const t = e.tasks.find((t) => t.attemptId === id)
    if (t) out.push({ taskId: t.taskId, day: e.day, amount: e.amount })
  }
  for (const m of b.misses)
    if (m.attemptId === id) out.push({ taskId: m.taskId, day: m.day, amount: 0, missed: true })
  return out
}
type Option = { key: string; title: string; selected: boolean }
function options(s: State, b: Book, id: string, t: Task, d: string, entry?: Activity) {
  const out: Option[] = []
  for (const a of b.attempts) {
    if (a.id === id || b.retired?.[a.id]) continue
    for (const other of a.plan.tasks) {
      if (!eligible(a, d, other) || !matches(t, other)) continue
      const dst = { attemptId: a.id, taskId: other.id }
      const existing = lookup(b, dst, d)
      if (existing && existing !== entry) continue
      if (!existing && b.misses.some((m) => m.day === d && key(m) === key(dst))) continue
      out.push({ key: 'task:' + key(dst), title: a.plan.title + ' · ' + other.title, selected: !!existing })
    }
  }
  for (const h of s.habits) {
    const linked = !!entry?.goals.includes(h.id)
    if (accepts(h, d, t.unit) && (!h.archived || linked))
      out.push({
        key: 'goal:' + h.id,
        title: h.title + ' · ' + (isSession(h.unit) ? '1 ' + h.unit.replace(/s$/i, '') : 'Actual ' + h.unit),
        selected: linked,
      })
  }
  if (t.metric === 'walk' && t.kind === 'duration') {
    for (const r of s.runs) {
      if (r.defId !== 'hard75' || r.archived || d < r.startDate || d > addDays(r.startDate, 74)) continue
      const selected = entry?.outdoor === r.id
      if (!selected && r.days[d]?.workout2?.done) continue
      out.push({
        key: 'outdoor:' + r.id,
        title: '75 Hard · I completed 45+ continuous minutes outdoors and followed the workout spacing rule.',
        selected,
      })
    }
  }
  return out
}

export function panels(s: State, d: string, now: string) {
  const b = s.challenges
  if (!b) return []
  return b.attempts.map((a) => {
    const stop = b.retired?.[a.id],
      archived = !!stop
    const active = d >= a.start && d <= a.lastDay && (!stop || d <= stop)
    const data = evidence(b, a.id)
    const settled = score(a, data, stop ?? addDays(now, -1))
    const view = score(a, data, d)
    const reviewDay = settled.firstReview?.day
    const status = archived
      ? 'Archived'
      : now < a.start
        ? 'Starts ' + label(a.start)
        : settled.restartDue
          ? 'Miss confirmed · Start a new copy'
          : settled.review
            ? 'Review needed'
            : settled.finished
              ? settled.won
                ? 'Completed'
                : 'Finished'
              : 'Day ' + dayNumFor(a.start, active ? d : now) + ' of ' + a.plan.days
    const open = view.blocks.find(
      (x) => x.start <= d && x.end >= d && a.plan.tasks.find((t) => t.id === x.taskId)?.required,
    )
    const progress = settled.required
      ? settled.earned +
        ' / ' +
        settled.required +
        ' requirements met · ' +
        (settled.finished || archived ? 'Final' : 'Through yesterday')
      : archived
        ? 'No required days scored'
        : now < a.start
          ? a.plan.days + ' days'
          : open
            ? 'First weekly target due ' + label(open.end)
            : 'First score after your day ends'
    const rows = a.plan.tasks
      .filter((t) => active && eligible(a, d, t))
      .map((task) => {
        const target = { attemptId: a.id, taskId: task.id }
        const entry = lookup(b, target, d)
        const first = entry?.tasks[0]
        const source =
          first && first.attemptId !== a.id
            ? b.attempts.find((v) => v.id === first.attemptId)?.plan.title
            : undefined
        const amount = entry?.amount ?? 0
        const block = view.blocks.find((x) => x.taskId === task.id && x.start <= d && d <= x.end)
        const missed = b.misses.some((x) => x.day === d && key(x) === key(target))
        const canMiss =
          !archived &&
          d < now &&
          task.required &&
          a.plan.miss === 'restart' &&
          (missed || (block ? block.end === d && block.days < block.target : amount < task.target))
        const detail = block
          ? block.days + ' / ' + block.target + ' days · Ends ' + label(block.end)
          : task.schedule.kind === 'weekdays'
            ? 'Selected weekdays'
            : 'Daily'
        return {
          task,
          amount,
          detail,
          missed,
          canMiss,
          source,
          options: source || archived || d > now ? [] : options(s, b, a.id, task, d, entry),
        }
      })
    return { attempt: a, status, progress, archived, active, reviewDay, rows }
  })
}

function editable(s: State, id: string, task: string, day: string, now: string) {
  const b = s.challenges
  const panel = panels(s, day, now).find((p) => p.attempt.id === id)
  const row = panel?.rows.find((r) => r.task.id === task)
  if (!b || !row || panel?.archived || day > now) throw Error('This date is not open for logging.')
  return { b, row, target: { attemptId: id, taskId: task } }
}

export function markMiss(s: State, id: string, task: string, day: string, now: string): State {
  const { b, row, target } = editable(s, id, task, day, now)
  if (!row.canMiss) throw Error('Only past, unmet requirements can be marked missed.')
  const misses = row.missed
    ? b.misses.filter((m) => m.day !== day || key(m) !== key(target))
    : [...b.misses, { day, ...target }]
  return validate({ ...s, challenges: { ...b, misses } })
}

// Removing an allocation keeps every other task. If a second task remains it
// becomes the editable source. Final removal retracts dependent goal credits.
export function logEntry(
  s: State,
  id: string,
  task: string,
  day: string,
  amount: number,
  selected: string[],
  now: string,
): State {
  const { b, row, target } = editable(s, id, task, day, now)
  const old = lookup(b, target, day)
  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    amount > 1e12 ||
    (amount && row.task.kind === 'check' && amount !== 1)
  )
    throw Error('Check the amount and try again.')
  if (row.source && amount) throw Error('Change this entry from its original challenge.')
  let next: Activity | undefined
  if (amount === 0) {
    if (!old) return s
    const tasks = old.tasks.filter((x) => key(x) !== key(target))
    if (tasks.length) next = { ...old, tasks }
  } else {
    if (row.missed) throw Error('Reopen the missed requirement before logging.')
    const links = new Set(selected)
    if (links.size !== selected.length || selected.some((k) => !row.options.some((o) => o.key === k)))
      throw Error('A destination changed. Reopen the entry.')
    next = {
      id: old?.id ?? uid(),
      day,
      amount,
      unit: row.task.unit,
      metric: row.task.metric,
      tasks: [target],
      goals: [],
    }
    for (const k of links) {
      const [kind, dest, taskId] = k.split(':')
      if (kind === 'goal') next.goals.push(dest)
      if (kind === 'task') next.tasks.push({ attemptId: dest, taskId })
      if (kind === 'outdoor') {
        if (next.outdoor || amount < 45)
          throw Error('Credit one outdoor workout only after 45 continuous minutes.')
        next.outdoor = dest
      }
    }
    // An archived workout was confirmed in its own right. Do not redirect
    // subsequent edits back to that locked attempt.
  }
  const activities = b.activities.filter((e) => e !== old)
  if (next) activities.push(next)
  const runs = s.runs.map((r) => {
    if (r.archived || !(old?.outdoor === r.id || next?.outdoor === r.id)) return r
    return {
      ...r,
      days: { ...r.days, [day]: { ...r.days[day], workout2: { done: next?.outdoor === r.id } } },
    }
  })
  return validate({ ...s, runs, challenges: { ...b, activities } })
}

export function retire(s: State, id: string, now: string): State {
  const b = s.challenges
  if (!b || b.retired?.[id] || !b.attempts.some((a) => a.id === id)) return s
  // Seal shared amounts in the retired run. Future edits to the remaining
  // live task must never rewrite an archived amount or duplicate a goal.
  const activities = b.activities.flatMap((e) => {
    const archived = e.tasks.filter((t) => t.attemptId === id)
    if (!archived.length || e.tasks.length === 1) return [e]
    const snapshot: Activity = {
      id: uid(),
      amount: e.amount,
      unit: e.unit,
      metric: e.metric,
      day: e.day,
      tasks: archived,
      goals: [],
    }
    return [snapshot, { ...e, tasks: e.tasks.filter((t) => t.attemptId !== id) }]
  })
  return validate({ ...s, challenges: { ...b, activities, retired: { ...b.retired, [id]: now } } })
}

export function challengeCsv(s: State): string[][] {
  const b = s.challenges
  if (!b) return []
  const rows: string[][] = []
  const idx = new Map(b.attempts.map((a) => [a.id, a]))
  for (const e of b.activities) {
    for (const x of e.tasks) {
      const a = idx.get(x.attemptId)!,
        t = a.plan.tasks.find((t) => t.id === x.taskId)!
      rows.push([
        e.day,
        a.plan.title,
        t.title,
        String(e.amount),
        t.unit,
        String(t.target),
        e.amount >= t.target ? 'Done' : 'Open',
      ])
    }
    for (const id of e.goals) {
      const g = s.habits.find((h) => h.id === id)!
      rows.push([
        e.day,
        'Goal',
        g.title,
        String(isSession(g.unit) ? 1 : e.amount),
        g.unit,
        String(g.target),
        'Challenge credit',
      ])
    }
  }
  for (const m of b.misses) {
    const a = idx.get(m.attemptId)!,
      t = a.plan.tasks.find((t) => t.id === m.taskId)!
    rows.push([m.day, a.plan.title, t.title, '', t.unit, fmt(t.target), 'Confirmed miss'])
  }
  return rows
}
