import { z } from 'zod'
import { addDays } from '../dates.ts'

export const exercises = [
  {
    key: 'day',
    name: 'An ideal day',
    question: 'Imagine an ordinary Tuesday next year. Which hour would you look forward to?',
    example: 'An hour on the trail before work',
  },
  {
    key: 'body',
    name: 'Physical confidence',
    question: 'What would you like to be able to do comfortably?',
    example: 'Hike ten miles and feel good the next morning',
  },
  {
    key: 'people',
    name: 'People',
    question: 'Who do you want more time with? Name something you could do together.',
    example: 'Cook with my sister once a month',
  },
  {
    key: 'craft',
    name: 'A skill to build',
    question: 'What would you make or perform if you had a year to practice?',
    example: 'Play a full song on the piano',
  },
  {
    key: 'next',
    name: 'Your next move',
    question: 'What can you do this week to get started?',
    example: 'Book my first lesson by Friday',
  },
] as const

export type Prompt = (typeof exercises)[number]['key']
const id = z.string().regex(/^[\w-]{1,100}$/)
const date = z
  .string()
  .regex(/^\d{4}-\d\d-\d\d$/)
  .refine((d) => d >= '1900-01-01' && d <= '2199-12-31' && addDays(d, 0) === d)
const answer = z.string().trim().max(400)
const answers = z.object({ day: answer, body: answer, people: answer, craft: answer, next: answer }).strict()
const wish = z.object({ id, title: z.string().trim().min(1).max(120), completedOn: date.optional() }).strict()
const unique = (rows: { id: string }[]) => rows.length === new Set(rows.map((r) => r.id)).size
const wishes = z.array(wish).max(150, 'Your bucket list has room for 150 ideas.').refine(unique)
const snapshot = z
  .object({ id, day: date, answers, wishes })
  .strict()
  .refine((row) => row.wishes.length > 0 || Object.values(row.answers).some(Boolean))
  .transform((row) => {
    // Parsing clones every nested value, so freezing a snapshot never locks the live list.
    Object.freeze(row.answers)
    row.wishes.forEach((entry) => Object.freeze(entry))
    Object.freeze(row.wishes)
    return Object.freeze(row)
  })
export const visionSchema = z
  .object({
    answers,
    wishes,
    snapshots: z.array(snapshot).max(60, 'You have 60 snapshots. Remove one to save another.').refine(unique),
  })
  .strict()
export type Vision = z.infer<typeof visionSchema>
type Frame = Pick<Vision, 'answers' | 'wishes'>
export const emptyVision = (): Vision => ({
  answers: { day: '', body: '', people: '', craft: '', next: '' },
  wishes: [],
  snapshots: [],
})

export function visionSummary(v: Frame) {
  const answered = exercises.filter((e) => !!v.answers[e.key]).length
  const done = v.wishes.filter((w) => !!w.completedOn).length
  const total = v.wishes.length
  const title =
    answered === 0 && total === 0
      ? 'Explore five prompts and start your bucket list.'
      : [
          answered + ' of ' + exercises.length + ' prompts',
          total ? done + ' of ' + total + ' crossed off' : 'Start a bucket list',
        ].join(' · ')
  return { title, done, total, answered }
}

export function suggestedGoal(text: string) {
  const singleLine = text.trim().replace(/\s+/g, ' ')
  const title = singleLine
    .slice(0, 120)
    .replace(/[\ud800-\udbff]$/, '')
    .trimEnd()
  return title === text ? { title } : { title, notes: text }
}

export function answerPrompt(v: Vision, key: Prompt, text: string): Vision {
  return { ...v, answers: { ...v.answers, [key]: answer.parse(text) } }
}

export function putWish(v: Vision, wishId: string, title: string): Vision {
  const old = v.wishes.find((w) => w.id === wishId)
  const next = wish.parse({ ...old, id: wishId, title })
  const updated = old ? v.wishes.map((w) => (w.id === wishId ? next : w)) : [next, ...v.wishes]
  return { ...v, wishes: wishes.parse(updated) }
}

export function setCompletion(v: Vision, wishId: string, day?: string): Vision {
  return {
    ...v,
    wishes: v.wishes.map((w) =>
      w.id !== wishId ? w : day ? { ...w, completedOn: date.parse(day) } : { id: w.id, title: w.title },
    ),
  }
}

export function removeWish(v: Vision, wishId: string): Vision {
  return { ...v, wishes: v.wishes.filter((w) => w.id !== wishId) }
}

export function saveSnapshot(v: Vision, snapshotId: string, day: string): Vision {
  if (v.snapshots.some((s) => s.id === snapshotId)) throw Error('This snapshot has already been saved.')
  if (v.snapshots.length >= 60) throw Error('You have 60 snapshots. Remove one to save another.')
  const next = snapshot.parse({ id: snapshotId, day, answers: v.answers, wishes: v.wishes })
  return { ...v, snapshots: [next, ...v.snapshots] }
}

export function removeSnapshot(v: Vision, snapshotId: string): Vision {
  return { ...v, snapshots: v.snapshots.filter((row) => row.id !== snapshotId) }
}

export function compareVision(then: Frame, now: Frame) {
  const prompts = exercises
    .filter((e) => then.answers[e.key] || now.answers[e.key])
    .map((e) => ({
      id: e.key,
      title: e.name,
      before: then.answers[e.key],
      after: now.answers[e.key],
    }))
  const a = new Map(then.wishes.map((w) => [w.id, w]))
  const b = new Map(now.wishes.map((w) => [w.id, w]))
  const label = (v?: Vision['wishes'][number]) =>
    v ? v.title + (v.completedOn ? ' · Done ' + v.completedOn : ' · Open') : ''
  const items = [...new Set([...a.keys(), ...b.keys()])].map((id) => ({
    id,
    title: 'Bucket list',
    before: label(a.get(id)),
    after: label(b.get(id)),
  }))
  const rows = [...prompts, ...items]
  return { rows, changed: rows.filter((row) => row.before !== row.after).length }
}

export function canSnapshot(v: Vision) {
  const latest = v.snapshots[0]
  return (
    (v.wishes.length > 0 || Object.values(v.answers).some(Boolean)) &&
    (!latest || compareVision(latest, v).changed > 0)
  )
}
