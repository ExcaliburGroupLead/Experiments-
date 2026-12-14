import { z } from 'zod'
import { defById } from '../challenges.ts'
import { addDays } from '../dates.ts'

const id = z
  .string()
  .regex(/^[\w-]{1,100}$/)
  .refine((s) => !Object.prototype.hasOwnProperty.call(Object.prototype, s))
const title = z.string().trim().min(1, 'Enter a name.').max(120, 'Use at most 120 characters.')
const day = z
  .string()
  .refine(
    (d) => /^\d{4}-\d\d-\d\d$/.test(d) && d >= '1900-01-01' && d <= '2199-12-31' && addDays(d, 0) === d,
    'Choose a valid date between 1900 and 2199.',
  )
const schedule = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('daily') }).strict(),
  z
    .object({
      kind: z.literal('weekdays'),
      days: z
        .array(z.number().int().min(0).max(6))
        .min(1, 'Pick at least one weekday.')
        .max(7)
        .refine((ds) => new Set(ds).size === ds.length, 'Pick each weekday only once.'),
    })
    .strict(),
  z.object({ kind: z.literal('quota'), days: z.number().int().min(1).max(7) }).strict(),
])

const task = z
  .object({
    id,
    title,
    kind: z.enum(['check', 'count', 'duration', 'photo']),
    target: z.number().finite().positive('Choose a target above zero.').max(1e12),
    unit: z.string().trim().max(24),
    metric: id,
    required: z.boolean(),
    schedule,
  })
  .strict()
  .superRefine((t, ctx) => {
    if (t.kind === 'duration' && t.unit !== 'min')
      ctx.addIssue({ code: 'custom', message: 'Use minutes for timed tasks.' })
    if (t.kind === 'count' && !t.unit) ctx.addIssue({ code: 'custom', message: 'Name the unit to count.' })
    if ((t.kind === 'check' || t.kind === 'photo') && t.target !== 1)
      ctx.addIssue({ code: 'custom', message: 'A check or photo counts once.' })
  })

const fields = z
  .object({
    id,
    edition: z.number().int().positive().safe(),
    title,
    days: z.number().int('Use whole days.').min(1, 'Choose 1 to 365 days.').max(365, 'Choose 1 to 365 days.'),
    miss: z.enum(['restart', 'continue']),
    tasks: z.array(task).min(1, 'Add at least one task.').max(12, 'Use up to 12 tasks.'),
  })
  .strict()
export type Schedule = z.infer<typeof schedule>
export type Task = z.infer<typeof task>
export type Plan = z.infer<typeof fields>

function legacy(id: 'hard75' | 'soft75'): Plan {
  const def = defById(id)!
  return {
    id,
    edition: 1,
    title: def.name,
    days: def.durationDays,
    miss: def.failMode === 'reset' ? 'restart' : 'continue',
    tasks: def.tasks.map((t) => ({
      id: t.id,
      title: t.label,
      kind: t.type === 'counter' ? 'count' : t.type === 'photo' ? 'photo' : 'check',
      unit: t.type === 'counter' ? t.unit : '',
      target: t.type === 'counter' ? t.target : 1,
      metric: t.id === 'workout2' ? 'outdoor' : t.id === 'workout1' ? 'workout' : t.id,
      required: true,
      schedule: { kind: 'daily' },
    })),
  }
}

export const presetIds = ['hard75', 'soft75', 'walk28', 'read30', 'focus14'] as const
const presets: Plan[] = [
  legacy('hard75'),
  legacy('soft75'),
  {
    id: 'walk28',
    edition: 1,
    title: 'Walk 28',
    days: 28,
    miss: 'continue',
    tasks: [
      {
        id: 'walk',
        title: 'Take a walk',
        kind: 'duration',
        target: 30,
        unit: 'min',
        metric: 'walk',
        required: true,
        schedule: { kind: 'quota', days: 3 },
      },
    ],
  },
  {
    id: 'read30',
    edition: 1,
    title: 'Read 30',
    days: 30,
    miss: 'continue',
    tasks: [
      {
        id: 'read',
        title: 'Read a book',
        kind: 'count',
        target: 10,
        unit: 'pages',
        metric: 'read',
        required: true,
        schedule: { kind: 'daily' },
      },
    ],
  },
  {
    id: 'focus14',
    edition: 1,
    title: 'Focus 14',
    days: 14,
    miss: 'continue',
    tasks: [
      {
        id: 'focus',
        title: 'Deep work',
        kind: 'duration',
        target: 25,
        unit: 'min',
        metric: 'focus',
        required: true,
        schedule: { kind: 'weekdays', days: [1, 2, 3, 4, 5] },
      },
    ],
  },
].map((p) => fields.parse(p))

const plan = fields.superRefine((p, ctx) => {
  if (new Set(p.tasks.map((t) => t.id)).size !== p.tasks.length)
    ctx.addIssue({ code: 'custom', message: 'Each task needs its own ID.' })
  if (!p.tasks.some((t) => t.required))
    ctx.addIssue({ code: 'custom', message: 'Mark at least one task as required.' })
  if (p.days % 7 && p.tasks.some((t) => t.schedule.kind === 'quota')) {
    const suggestion = Math.max(7, Math.min(364, Math.round(p.days / 7) * 7))
    ctx.addIssue({ code: 'custom', message: `Weekly goals need whole weeks. Try ${suggestion} days.` })
  }
  if (p.id !== 'hard75' && p.tasks.some((t) => t.kind === 'photo'))
    ctx.addIssue({ code: 'custom', message: 'Only the original 75 Hard plan can require a photo.' })
  // Both objects are projected through the same strict schema, with deterministic key order.
  const original = presets.find((x) => x.id === p.id)
  if (original && JSON.stringify(original) !== JSON.stringify(p))
    ctx.addIssue({ code: 'custom', message: 'Make a custom copy before editing this template.' })
})

export function parsePlan(input: unknown): Plan {
  return plan.parse(input)
}

export function template(id: string): Plan {
  const p = presets.find((x) => x.id === id)
  if (!p) throw new Error('Unknown challenge template.')
  return parsePlan(p)
}

export function clonePlan(p: Plan, id: string): Plan {
  if (id === p.id || presets.some((x) => x.id === id)) throw new Error('Choose a new ID for this copy.')
  return parsePlan({
    ...p,
    id,
    edition: 1,
    title: ('Custom · ' + p.title).slice(0, 120),
    tasks: p.tasks.map((t) =>
      t.kind === 'photo' ? { ...t, kind: 'check', metric: 'self-report', title: 'Take a progress photo' } : t,
    ),
  })
}

export function scheduledOn(t: Task, d: string): boolean {
  return t.schedule.kind !== 'weekdays' || t.schedule.days.includes(new Date(d + 'T12:00:00').getDay())
}

const zone = z
  .string()
  .min(1)
  .max(100)
  .refine((value) => {
    if (/^[+-]/.test(value)) return false
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: value })
      return true
    } catch {
      return false
    }
  }, 'Choose an available time zone.')

const attempt = z
  .object({
    id,
    plan,
    start: day,
    lastDay: day,
    zone,
    cutoff: z.number().int().min(0).max(6),
  })
  .strict()
  .superRefine((a, ctx) => {
    if (a.lastDay !== addDays(a.start, a.plan.days - 1))
      ctx.addIssue({ code: 'custom', message: 'The end date must match the challenge length.' })
    // Even a valid weekday list can miss the entire window of a short plan.
    const dates = Array.from({ length: Math.min(7, a.plan.days) }, (_, i) => addDays(a.start, i))
    if (!a.plan.tasks.some((t) => t.required && dates.some((d) => scheduledOn(t, d))))
      ctx.addIssue({
        code: 'custom',
        message: 'No required task is scheduled. Change the start date or weekdays.',
      })
  })

export type Attempt = z.infer<typeof attempt>

export function parseAttempt(input: unknown): Attempt {
  // Zod returns a deep copy. Freeze it as well, including each editable nested array.
  const a = attempt.parse(input)
  for (const t of a.plan.tasks) {
    if (t.schedule.kind === 'weekdays') Object.freeze(t.schedule.days)
    Object.freeze(t.schedule)
    Object.freeze(t)
  }
  Object.freeze(a.plan.tasks)
  Object.freeze(a.plan)
  return Object.freeze(a)
}

export function freezePlan(p: Plan, start: string, id: string, zone: string, cutoff: number): Attempt {
  const lastDay = addDays(day.parse(start), p.days - 1)
  return parseAttempt({ id, plan: p, start, lastDay, zone, cutoff })
}

export function planError(error: unknown): string {
  if (error instanceof z.ZodError) {
    const issue = error.issues[0]
    const prefix =
      issue.path[0] === 'tasks' && typeof issue.path[1] === 'number' ? `Task ${issue.path[1] + 1} · ` : ''
    return prefix + issue.message
  }
  return error instanceof Error ? error.message : 'Check the challenge rules and try again.'
}
