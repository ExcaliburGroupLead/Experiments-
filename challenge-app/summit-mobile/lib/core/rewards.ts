import { addDays } from '../dates.ts'
import { definition, inHistory, label, scheduled, type State } from '../model.ts'
import { isDayComplete, isTaskSatisfied } from '../logic.ts'
import { eligible, key } from './activity.ts'

// Points are a projection. A correction, restore, undo or linked goal never
// needs a second write, and adding destinations cannot multiply the award.
const rates = { active: 10, program: 5, journal: 5 }
const perLevel = 100
const tiers = [
  { start: 50, name: 'Summit' },
  { start: 30, name: 'High camp' },
  { start: 15, name: 'Ridgeline' },
  { start: 5, name: 'Ascent' },
  { start: 1, name: 'Trailhead' },
]
function badge(title: string, rule: string, count: number, target: number) {
  return { title, rule, earned: count >= target, progress: Math.min(count, target), target }
}

export function rewards(s: State, now: string) {
  const active = new Set<string>()
  const program = new Set<string>()
  const journal = new Set<string>()
  const main = new Set<string>()
  let bestRun = 0
  for (const r of s.runs) {
    const def = definition(r)
    let completed = 0
    for (const [day, row] of Object.entries(r.days)) {
      if (day > now || !inHistory(r, day)) continue
      if (def.tasks.some((t) => !row[t.id]?.rest && isTaskSatisfied(def, t, row[t.id]))) active.add(day)
      if (day >= r.startDate && isDayComplete(def, row)) {
        program.add(day)
        completed++
      }
    }
    bestRun = Math.max(bestRun, completed)
  }
  for (const h of s.habits) {
    for (const [day, n] of Object.entries(h.logs)) {
      if (day > now || !scheduled(h, day)) continue
      if (h.kind === 'total' ? n > 0 : n >= h.target) active.add(day)
    }
  }

  const b = s.challenges
  if (b) {
    const tasks = new Map(
      b.attempts.flatMap((a) => a.plan.tasks.map((t) => [a.id + ':' + t.id, { a, t }] as const)),
    )
    const misses = new Set(b.misses.map((x) => key(x) + ':' + x.day))
    for (const e of b.activities) {
      if (e.day > now || active.has(e.day)) continue
      for (const target of e.tasks) {
        const match = tasks.get(key(target))
        if (!match) continue
        const { a, t } = match
        if (!eligible(a, e.day, t) || e.day > (b.retired?.[a.id] ?? a.lastDay)) continue
        // A weekly miss can coexist with a valid walk on the closing day.
        if (t.schedule.kind !== 'quota' && misses.has(key(target) + ':' + e.day)) continue
        if (e.amount >= t.target) {
          active.add(e.day)
          break
        }
      }
    }
  }
  for (const task of s.planner?.tasks ?? []) {
    if (!task.done || task.day > now) continue
    active.add(task.day)
    if (task.main) main.add(task.day)
  }
  let focused = 0
  for (const session of s.planner?.sessions ?? []) {
    if (session.day > now) continue
    active.add(session.day)
    focused++
  }
  for (const [day, entry] of Object.entries(s.journal)) {
    if (day <= now && (entry.note.trim() || entry.mood > 0 || entry.rating)) journal.add(day)
  }

  let bestStreak = 0,
    streak = 0,
    yesterday = ''
  for (const day of [...active].sort()) {
    streak = yesterday && day === addDays(yesterday, 1) ? streak + 1 : 1
    bestStreak = Math.max(bestStreak, streak)
    yesterday = day
  }
  const monthly = new Map<string, number>()
  const breakdown = [
    { title: 'Active day', days: active, amount: rates.active },
    { title: 'Full 75 Hard or Soft day', days: program, amount: rates.program },
    { title: 'Journal check-in', days: journal, amount: rates.journal },
  ].map(({ title, days, amount }) => {
    for (const day of days) {
      const month = day.slice(0, 7)
      monthly.set(month, (monthly.get(month) ?? 0) + amount)
    }
    return { title, amount, earned: days.has(now), total: days.size * amount }
  })
  const xp = breakdown.reduce((sum, item) => sum + item.total, 0)
  const dailyCap = breakdown.reduce((sum, item) => sum + item.amount, 0)
  const today = breakdown.reduce((sum, item) => sum + (item.earned ? item.amount : 0), 0)
  const level = 1 + Math.floor(xp / perLevel)
  const tier = tiers.find((t) => level >= t.start)!
  const month = now.slice(0, 7)
  const current = monthly.get(month) ?? 0
  let best: { month: string; xp: number } | undefined
  for (const [m, n] of monthly) {
    if (m === month) continue
    if (!best || n > best.xp || (n === best.xp && m > best.month)) best = { month: m, xp: n }
  }
  const monthLabel = (key: string) => label(key + '-01', { month: 'short', year: 'numeric' })
  const bestLabel = best ? monthLabel(best.month) : 'Previous best'
  const recordText = !best
    ? current
      ? 'Your first month with points.'
      : 'Earn points to set your first monthly record.'
    : current > best.xp
      ? 'New monthly best!'
      : current === best.xp
        ? 'You matched your best month.'
        : best.xp - current + ' XP to match your best month.'
  const badges = [
    badge('First step', 'Log one active day', active.size, 1),
    badge('Top priority', 'Finish your main task on 3 days', main.size, 3),
    badge('Deep focus', 'Save 5 focus sessions', focused, 5),
    badge('Reflection', 'Check in on 7 journal days', journal.size, 7),
    badge('Seven straight', 'Log 7 active days in a row', bestStreak, 7),
    badge('Complete day', 'Meet every 75 Hard or Soft requirement in one day', program.size, 1),
    badge('Momentum', 'Log 30 active days', active.size, 30),
    badge('Summit', 'Complete all 75 days of one program', bestRun, 75),
  ]
  const unlocked = badges.filter((b) => b.earned).length
  const next = badges
    .filter((b) => !b.earned)
    .sort((a, b) => b.progress / b.target - a.progress / a.target)[0]
  return {
    xp,
    today,
    dailyCap,
    level,
    tier: tier.name,
    progress: xp % perLevel,
    remaining: perLevel - (xp % perLevel),
    monthly: { current, label: monthLabel(month), best: best?.xp, bestLabel, recordText },
    breakdown,
    badges,
    unlocked,
    next,
  }
}

export const scoringNote =
  'Complete a habit, challenge task, to-do or focus session, or log goal progress manually for an active day. Practice earns active day points only. Each award counts once per day. Edits update your score.'
