import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addDays } from '../lib/dates.ts'
import { historySummary, initial } from '../lib/model.ts'
import { emptyBook, type Book } from '../lib/core/activity.ts'
import { clonePlan, freezePlan, template, type Plan } from '../lib/core/plan.ts'
import { planInsights, plansInRange, scoreCaption, planDetail } from '../lib/core/insights.ts'

const start = '2027-01-01'
const day = (n: number) => addDays(start, n - 1)
function attempt(p: Plan, id: string, first = start) {
  return freezePlan(p, first, id, 'America/Chicago', 0)
}
const read = attempt(template('read30'), 'read-a')
const walk = attempt(template('walk28'), 'walk-a')
function log(book: Book, id: string, task: string, n: number, amount: number) {
  const t = book.attempts.find((a) => a.id === id)!.plan.tasks.find((t) => t.id === task)!
  book.activities.push({
    id: 'entry-' + book.activities.length,
    day: day(n),
    amount,
    unit: t.unit,
    metric: t.metric,
    goals: [],
    tasks: [{ attemptId: id, taskId: task }],
  })
}

test('legacy data, out-of-range dates and attempts retired before starting contribute no rows', () => {
  const book = { ...emptyBook(), attempts: [read] }
  assert.equal(planInsights(undefined, day(1), day(7), day(7)), null)
  assert.equal(planInsights(book, day(-6), day(0), day(7)), null)
  assert.equal(planInsights(book, day(31), day(37), day(37)), null)
  assert.deepEqual(plansInRange({ ...book, retired: { [read.id]: day(0) } }, day(-1), day(7)), [])
  const future = planInsights(book, start, '2027-12-31', day(0))!
  assert.deepEqual([future.required, future.rows[0].today, future.openCount], [0, null, 0])
})

test('today appears separately from the required score, with no change to 75 or habit totals', () => {
  const book = { ...emptyBook(), attempts: [read] }
  for (const n of [1, 2, 5, 7, 9, 10]) log(book, read.id, 'read', n, 15)
  const report = planInsights(book, day(4), day(10), day(10))!
  assert.deepEqual([report.earned, report.required], [3, 6])
  assert.deepEqual(report.rows[0].today, { earned: 1, required: 1 })
  const s = initial()
  assert.deepEqual(historySummary({ ...s, version: 4, challenges: book }, start), historySummary(s, start))
})

test('quota uses its closing date, with the whole week of evidence even across years', () => {
  const prior = attempt(template('walk28'), 'prior', day(-5))
  const book = { ...emptyBook(), attempts: [prior] }
  for (const n of [-4, -2, 1]) log(book, prior.id, 'walk', n, 30)
  const live = planInsights(book, start, '2027-12-31', start)!
  assert.deepEqual([live.required, live.openCount, live.rows[0].open[0].days], [0, 1, 3])
  assert.deepEqual(live.rows[0].today, { earned: 0, required: 0 })
  const settled = planInsights(book, start, '2027-12-31', day(2))!
  assert.deepEqual([settled.earned, settled.required, settled.openCount], [1, 1, 1])
  assert.equal(settled.rows[0].open[0].days, 0)
  const previous = planInsights(book, '2026-01-01', '2026-12-31', day(2))!
  assert.deepEqual([previous.required, previous.openCount, previous.rows[0].today], [0, 0, null])
  const later = planInsights(book, day(2), day(8), day(9))!
  assert.deepEqual([later.earned, later.required, later.openCount], [0, 1, 0])
})

test('off days, optional tasks and multiple weekly targets stay separate', () => {
  const p = clonePlan(template('focus14'), 'mixed')
  const t = walk.plan.tasks[0]
  p.tasks.push(t, { ...t, id: 'second' }, { ...t, id: 'extra', required: false })
  const a = attempt(p, 'mix')
  const book = { ...emptyBook(), attempts: [a] }
  for (const n of [1, 2, 7]) log(book, a.id, 'walk', n, 32)
  log(book, a.id, 'focus', 7, 35)
  const seventh = planInsights(book, start, day(7), day(7))!
  assert.deepEqual([seventh.earned, seventh.required, seventh.openCount], [0, 4, 2])
  assert.deepEqual(seventh.rows[0].today, { earned: 1, required: 1 })
  assert.deepEqual(
    seventh.rows[0].open.map((x) => x.days),
    [3, 0],
  )
  const eighth = planInsights(book, start, day(8), day(8))!
  assert.deepEqual([eighth.earned, eighth.required, eighth.openCount], [2, 7, 2])
})

test('retired copies keep their separate scores, with no partial week charged after retirement', () => {
  const second = attempt(read.plan, 'read-b', day(3))
  const book = {
    ...emptyBook(),
    attempts: [read, second, walk],
    retired: { [read.id]: day(5), [walk.id]: day(6) },
  }
  log(book, read.id, 'read', 5, 12)
  const report = planInsights(book, day(3), day(9), day(9))!
  assert.deepEqual(
    report.rows.map((r) => [r.id, r.earned, r.required]),
    [
      ['read-a', 1, 3],
      ['read-b', 0, 6],
      ['walk-a', 0, 0],
    ],
  )
  assert.equal(report.openCount, 0)
  assert.equal(report.rows[0].today, null)
  assert.deepEqual(plansInRange(book, day(7), day(9)), [second])
})

test('7, 30, 90 day and year cutoffs isolate the selected range and keep current progress explicit', () => {
  const year = attempt({ ...clonePlan(read.plan, 'reading'), days: 365 }, 'year')
  const book = { ...emptyBook(), attempts: [year] }
  for (const n of [1, 276, 336, 359, 365]) log(book, year.id, 'read', n, 15)
  for (const [span, earned] of [
    [7, 1],
    [30, 2],
    [90, 3],
    [365, 4],
  ]) {
    const report = planInsights(book, day(366 - span), day(365), day(365))!
    assert.deepEqual([report.earned, report.required], [earned, span - 1])
    assert.match(scoreCaption(report), /December 30, 2027/)
    assert.match(planDetail(report.rows[0], day(365)), /Today · 1 of 1 task/)
  }
  const complete = planInsights(book, start, day(365), day(366))!
  assert.deepEqual([complete.earned, complete.required, complete.rows[0].today], [5, 365, null])
})
