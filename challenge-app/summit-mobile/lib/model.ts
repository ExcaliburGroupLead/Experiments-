import { plannerSchema, verifyPlanner, isBreak as plannedRest } from './core/planner.ts'
import { visionSchema } from './core/vision.ts'
import { notebookSchema } from './core/notebook.ts'
import { bookSchema, verifyBook, goalAmount, disconnectOutdoor } from './core/activity.ts'
import { newId } from './uuid.ts'
import { z } from 'zod'
import { addDays, dayNumFor, todayKey, toDateKey, mondayOf } from './dates.ts'
import { convertV1, parseBackup } from './backup.ts'
import { defById } from './challenges.ts'
import { isTaskSatisfied, isDayComplete, restUsedInWeek, completedCount, firstFailDay } from './logic.ts'
import type { ChallengeInstance } from './types.ts'

const date = z
  .string()
  .regex(/^\d{4}-\d\d-\d\d$/)
  .refine((d) => d === addDays(d, 0) && d >= '1900-01-01' && d <= '2199-12-31')
const id = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[\w-]+$/)
  .refine((x) => !Object.prototype.hasOwnProperty.call(Object.prototype, x))
const amount = z.number().finite().nonnegative().max(1e12)
const task = z
  .object({
    done: z.boolean().optional(),
    count: amount.optional(),
    rest: z.boolean().optional(),
  })
  .strict()
const runShape = z
  .object({
    id,
    defId: z.enum(['hard75', 'soft75']),
    startDate: date,
    practice: date.optional(),
    archived: z.boolean(),
    softMode: z.boolean(),
    finishCounted: z.boolean(),
    days: z.record(date, z.record(id, task)),
    end: date.optional(),
  })
  .strict()
export const icons = [
  'star',
  'move',
  'outside',
  'food',
  'water',
  'book',
  'photo',
  'money',
  'moon',
  'heart',
  'mind',
  'work',
  'music',
  'code',
  'pencil',
  'target',
] as const
const habitShape = z
  .object({
    id,
    title: z.string().trim().min(1).max(120),
    icon: z.enum(icons),
    start: date,
    end: date.optional(),
    kind: z.enum(['check', 'count', 'total']),
    weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    target: amount.positive(),
    unit: z.string().max(24),
    step: amount.positive(),
    logs: z.record(date, amount),
    archived: z.boolean(),
    linked: z.string().max(100).optional(),
    milestoneGoal: z.literal(true).optional(),
    notes: z.string().max(500).optional(),
  })
  .strict()
  .refine((x) => !x.end || x.end >= x.start)
  // A milestone goal takes its denominator from linked tasks. The fixed target
  // only satisfies the existing numeric storage layout, never the UI.
  .refine(
    (h) =>
      !h.milestoneGoal ||
      (h.kind === 'total' &&
        h.unit === 'milestones' &&
        h.target === 1 &&
        h.step === 1 &&
        h.linked === undefined &&
        !Object.keys(h.logs).length),
    'Milestone goals can only receive progress from tasks.',
  )
const stateShape = z
  .object({
    version: z.union([z.literal(3), z.literal(4)]),
    challenges: bookSchema.optional(),
    planner: plannerSchema.optional(),
    pages: notebookSchema.optional(),
    vision: visionSchema.optional(),
    profile: z.string().max(60),
    runs: z.array(runShape),
    habits: z.array(habitShape),
    journal: z.record(
      date,
      z
        .object({
          note: z.string().max(3000),
          mood: z.number().int().min(0).max(5),
          rating: z.number().int().min(1).max(10).optional(),
        })
        .strict(),
    ),
    rollover: z.number().int().min(0).max(6),
    diet: z.string().max(220),
    book: z.string().max(120),
  })
  .strict()
  .refine((s) => (s.version === 4) === !!s.challenges)
  .refine((s) => new Set([...s.habits, ...s.runs].map((a) => a.id)).size === s.runs.length + s.habits.length)
export type State = z.infer<typeof stateShape>
export type Habit = State['habits'][number]
export type Run = State['runs'][number]
export type IconName = (typeof icons)[number]
export function validate(x: unknown): State {
  const data = stateShape.parse(x)
  if (
    data.version === 3 &&
    (data.planner ||
      data.vision ||
      data.pages ||
      data.habits.some((h) => h.milestoneGoal) ||
      Object.values(data.journal).some((j) => j.rating !== undefined))
  )
    throw Error('Use the updated tracker to save this record.')
  if (data.planner) verifyPlanner(data.planner, data.habits)
  verifyBook(data)
  return data
}
export const uid = () => newId()
export const week = [1, 2, 3, 4, 5, 6, 0]
export function newRun(startDate: string, defId: Run['defId'] = 'hard75', now = todayKey()): Run {
  return {
    id: uid(),
    defId,
    startDate,
    practice: startDate > now ? now : undefined,
    archived: false,
    softMode: false,
    finishCounted: false,
    days: {},
  }
}
export function initial(): State {
  const today = todayKey()
  return {
    version: 3,
    profile: '',
    runs: [{ ...newRun('2027-01-01', 'hard75', today), practice: '2026-12-13' }],
    habits: [],
    journal: {},
    rollover: 0,
    diet: '',
    book: '',
  }
}
export function localDay(rollover = 0, time = new Date()) {
  const key = toDateKey(time)
  return time.getHours() < rollover ? addDays(key, -1) : key
}
export function label(d: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  return new Date(d + 'T12:00:00').toLocaleDateString('en-US', opts)
}
export const fullDate = (d: string) => label(d, { month: 'long', day: 'numeric', year: 'numeric' })
export const fmt = (n: number) => Number(n.toFixed(3)).toLocaleString('en-US')
export const rounded = (x: number) => Math.round(x * 1000) / 1000
export const range = (n: number) => Array.from({ length: n }, (_, i) => i)
export const dayOf = (d: string) => new Date(d + 'T12:00:00').getDay()
export const weekDays = (d: string) => range(7).map((i) => addDays(mondayOf(d), i))
export const pct = (n: number, total: number) =>
  !total ? 0 : n >= total ? 100 : Math.min(99, Math.round((n / total) * 100))
export const within = (d: string, from: string, to?: string) => d >= from && (!to || d <= to)
export const isBreak = (s: State, d: string, id: string) => plannedRest(s.planner, id, d)
export const scheduled = (h: Habit, d: string) =>
  within(d, h.start, h.end) && h.weekdays.includes(dayOf(d)) && (!h.archived || !!h.logs[d])
export const definition = (r: Run) => defById(r.defId)!
const lastScheduledDay = (r: Run) => addDays(r.startDate, definition(r).durationDays - 1)
const inSchedule = (r: Run, d: string) => within(d, r.practice ?? r.startDate, lastScheduledDay(r))
export const activeRun = (r: Run, d: string) => !r.archived && inSchedule(r, d) && (!r.end || d <= r.end)

// The closure date belongs to the replacement. A prior log on that day stays in
// the old attempt's detail, but must never be counted again on the calendar.
export function inHistory(r: Run, d: string): boolean {
  if (!r.archived) return activeRun(r, d)
  if (!inSchedule(r, d)) return false
  if (r.end) return d < r.end
  // Legacy archives have no reliable end. Only explicit entries are evidence.
  return definition(r).tasks.some(({ id }) => {
    const task = r.days[d]?.[id]
    return task?.count !== undefined || task?.done !== undefined || task?.rest !== undefined
  })
}

export const hasPartialHistory = (s: State, from: string, to: string) =>
  s.runs.some((r) => r.archived && !r.end && (r.practice ?? r.startDate) <= to && lastScheduledDay(r) >= from)
export function runStats(r: Run, d: string) {
  const def = definition(r),
    day = dayNumFor(r.startDate, d)
  const done = completedCount(def, r, d),
    fail = r.archived && !r.end ? null : firstFailDay(def, r, d)
  return {
    day,
    done,
    fail,
    ended: day > 75,
    practice: day < 1,
    strict: !r.softMode && def.failMode === 'reset',
    win: done === 75,
  }
}
export type Item = {
  key: string
  title: string
  sub: string
  icon: IconName
  done: boolean
  value: number
  target: number
  step: number
  unit: string
  run?: Run
  task?: string
  habit?: Habit
  canRest?: boolean
  rest?: boolean
  count: boolean
}
const order = ['workout1', 'workout2', 'workout', 'water', 'diet', 'read', 'photo']
export const items = (s: State, d: string) => projectItems(s, d, activeRun)
export const historyItems = (s: State, d: string) => projectItems(s, d, inHistory)

function projectItems(s: State, d: string, eligible: (r: Run, d: string) => boolean): Item[] {
  const rows: Item[] = []
  for (const r of s.runs.filter((r) => eligible(r, d))) {
    const def = definition(r),
      hard = r.defId === 'hard75'
    for (const t of [...def.tasks].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))) {
      const rec = r.days[d]?.[t.id]
      const done = isTaskSatisfied(def, t, rec)
      const copy: Record<string, [IconName, string, string]> = {
        workout1: ['move', 'Workout', '45 min · Indoor or outdoor'],
        workout2: ['outside', 'Outdoor workout', '45 min · Outdoors'],
        workout: ['move', 'Workout', '45 min · One rest day per week'],
        water: ['water', 'Drink water', hard ? '1 gallon · Plain water' : '3 liters of water'],
        diet: [
          'food',
          hard ? 'Follow your diet' : 'Eat well',
          hard
            ? (s.diet ? s.diet + ' · ' : '') + 'No cheat meals or alcohol'
            : 'Drink only on social occasions',
        ],
        read: [
          'book',
          'Read 10 pages',
          s.book || (hard ? 'Nonfiction · Personal development' : 'A book that helps you grow'),
        ],
        photo: ['photo', 'Progress photo', 'Take a photo today'],
      }
      const [icon, title, sub] = copy[t.id]
      rows.push({
        key: r.id + ':' + t.id,
        run: r,
        task: t.id,
        icon,
        title,
        sub,
        done,
        count: t.type === 'counter',
        value: t.type === 'counter' ? (rec?.count ?? 0) : Number(done),
        target: t.type === 'counter' ? t.target : 1,
        step: t.type === 'counter' ? t.step : 1,
        unit: t.type === 'counter' ? t.unit : '',
        canRest: t.id === def.recovery?.taskId && (!restUsedInWeek(r, t.id, d) || !!rec?.rest),
        rest: rec?.rest,
      })
    }
  }
  for (const h of s.habits.filter((h) => h.kind !== 'total' && scheduled(h, d) && !isBreak(s, d, h.id))) {
    const value = h.logs[d] ?? 0
    rows.push({
      key: h.id,
      habit: h,
      icon: h.icon,
      title: h.title,
      sub: h.notes || scheduleText(h),
      value,
      target: h.target,
      step: h.step,
      unit: h.unit,
      done: value >= h.target,
      count: h.kind === 'count',
    })
  }
  return rows
}
export const scheduleText = (h: Habit) =>
  h.weekdays.length === 7
    ? 'Every day'
    : week
        .filter((i) => h.weekdays.includes(i))
        .map((i) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i])
        .join(', ')
export const challengeSources = [
  { id: '75:workouts', title: '75 Hard · Both workouts', unit: 'workouts' },
  { id: '75:minutes', title: '75 Hard · Training time', unit: 'minutes' },
  { id: '75:outdoor', title: '75 Hard · Outdoor workout', unit: 'sessions' },
  { id: '75:read', title: '75 Hard · Pages read', unit: 'pages' },
  { id: '75:diet', title: '75 Hard · Diet followed', unit: 'days' },
  { id: '75:water', title: '75 Hard · Water intake', unit: 'oz' },
  { id: '75:complete', title: '75 Hard · Complete days', unit: 'days' },
]
export function sources(s: State) {
  return [
    ...challengeSources,
    ...s.habits
      .filter((a) => a.kind !== 'total')
      .map((a) => ({ id: a.id, title: a.title, unit: a.unit || 'times' })),
  ]
}
export function total(h: Habit, s: State, until = '2199-12-31') {
  if (h.milestoneGoal)
    return s.planner?.tasks.filter((t) => t.goalId === h.id && t.done && t.day <= until).length ?? 0
  const src = s.habits.find((a) => a.id === h.linked && a.kind !== 'total')
  const include = (d: string) => within(d, h.start, h.end) && d <= until
  let sum = [h, ...(src ? [src] : [])].reduce(
    (v, a) =>
      v +
      Object.entries(a.logs).reduce(
        (n, [d, x]) => n + (include(d) && within(d, a.start, a.end) && a.weekdays.includes(dayOf(d)) ? x : 0),
        0,
      ),
    0,
  )
  if (h.linked?.startsWith('75:')) {
    // A restart on a logged date cannot double-count that day's work.
    const values = new Map<string, number>()
    for (const r of s.runs.filter((a) => a.defId === 'hard75'))
      for (const [d, day] of Object.entries(r.days)) {
        if (!include(d) || !within(d, r.startDate, addDays(r.startDate, 74))) continue
        const workouts = Number(!!day.workout1?.done) + Number(!!day.workout2?.done)
        const amounts: Record<string, number> = {
          workouts,
          minutes: 45 * workouts,
          outdoor: Number(!!day.workout2?.done),
          read: day.read?.done ? 10 : 0,
          diet: Number(!!day.diet?.done),
          water: day.water?.count || 0,
          complete: Number(dayComplete(r, d)),
        }
        values.set(d, Math.max(values.get(d) || 0, amounts[h.linked.slice(3)] || 0))
      }
    for (const n of values.values()) sum += n
  }
  return rounded(sum + goalAmount(s, h.id, until))
}
export function record(s: State, d: string, item: Item, value: number, rest = false): State {
  if (!Number.isFinite(value) || value < 0 || value > 1e12) return s
  const x = rounded(value)
  if (item.habit) return logHabit(s, d, item.habit.id, x)
  if (item.task === 'workout2' && item.run && activeRun(item.run, d)) s = disconnectOutdoor(s, item.run.id, d)
  return {
    ...s,
    runs: s.runs.map((r) => {
      if (r.archived || r.id !== item.run?.id || !item.task || !activeRun(r, d)) return r
      if (rest && (!item.canRest || restUsedInWeek(r, item.task, d))) return r
      const days = {
        ...r.days,
        [d]: {
          ...r.days[d],
          [item.task]: item.count ? { count: x } : rest ? { rest: true } : { done: !!x },
        },
      }
      return { ...r, days }
    }),
  }
}
export function logHabit(s: State, d: string, id: string, value: number): State {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1e12 ||
    s.habits.some((h) => h.id === id && h.milestoneGoal)
  )
    return s
  return {
    ...s,
    habits: s.habits.map((h) =>
      !h.archived && h.id === id && scheduled(h, d) && !isBreak(s, d, id)
        ? { ...h, logs: { ...h.logs, [d]: rounded(value) } }
        : h,
    ),
  }
}
export const summary = (s: State, d: string) => summarize(items(s, d))
export const historySummary = (s: State, d: string) => summarize(historyItems(s, d))

function summarize(rows: Item[]) {
  const done = rows.filter((x) => x.done).length
  return {
    done,
    n: rows.length,
    rate: pct(done, rows.length),
    full: !!done && done === rows.length,
    started: rows.some((x) => x.value > 0),
  }
}
export function streak(s: State, d: string, h?: Habit) {
  let result = 0
  const dates = h
    ? [h.start]
    : [...s.runs.map((r) => r.practice ?? r.startDate), ...s.habits.map((a) => a.start)]
  const earliest = dates.sort()[0] ?? d
  for (let i = 0; i < 5000; i++) {
    const date = addDays(d, -i)
    if (date < earliest) break
    if (h && (isBreak(s, date, h.id) || !scheduled(h, date) || h.kind === 'total')) continue
    const day = h ? { n: 1, full: (h.logs[date] || 0) >= h.target } : historySummary(s, date)
    if (!day.n) continue
    if (day.full) result++
    else if (i > 0) break
  }
  return result
}
export function closeRun(s: State, id: string, now: string, next?: Run): State {
  if (!s.runs.some((r) => r.id === id && !r.archived)) return s
  const runs = s.runs.map((r) => (r.id === id ? { ...r, archived: true, end: now } : r))
  return { ...s, runs: next ? [next, ...runs] : runs }
}
export function backup(text: string): { data: State; photos: Record<string, string> } {
  const raw = JSON.parse(text, (key, value) => {
    if (key === '__proto__') throw Error('Invalid backup key.')
    return value
  })
  if (raw.format === 'summit-3' || raw.format === 'summit-4') {
    if (
      raw.format !== 'summit-' + raw.data?.version ||
      Object.keys(raw).some((k) => !['format', 'data', 'photos'].includes(k))
    )
      throw Error('Unexpected backup format.')
    const photos = z
      .record(
        z.string().regex(/^[\w-]+:\d{4}-\d\d-\d\d$/),
        z.string().regex(/^data:image\/(jpeg|png|webp|gif);base64,[a-zA-Z0-9+/]+=*$/),
      )
      .parse(raw.photos || {})
    const data = validate(raw.data)
    for (const k of Object.keys(photos)) {
      if (
        !data.runs.some((r) => r.id === k.slice(0, -11) && r.defId === 'hard75') ||
        !date.safeParse(k.slice(-10)).success
      )
        throw Error('Photo does not match a 75 Hard attempt.')
    }
    return { data, photos }
  }
  if (raw.format && raw.format !== 'challenge-app-backup') throw Error('Update Summit to read this file.')
  const parsed = parseBackup(text)
  const legacy = parsed.kind === 'v1' ? convertV1(parsed.v1) : null
  const runs: ChallengeInstance[] =
    parsed.kind === 'v2' ? Object.values(parsed.state.instances) : [legacy!.instance]
  const habits =
    parsed.kind === 'v2'
      ? parsed.state.goals.map((g) => ({
          id: g.id,
          title: g.name,
          icon: 'star',
          start: g.createdDate,
          kind: 'check',
          target: 1,
          step: 1,
          weekdays: week,
          unit: '',
          logs: Object.fromEntries(Object.keys(g.days).map((d) => [d, 1])),
          archived: g.archived,
        }))
      : []
  const photos = parsed.kind === 'v2' ? parsed.photos : legacy!.photos
  return { data: validate({ ...initial(), habits, runs }), photos }
}
export const dayComplete = (r: Run, d: string) => isDayComplete(definition(r), r.days[d])
