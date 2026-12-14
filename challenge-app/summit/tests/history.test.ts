import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  closeRun,
  hasPartialHistory,
  historyItems,
  historySummary,
  initial,
  items,
  newRun,
  pct,
  record,
  streak,
  summary,
  type State,
} from '../lib/model.ts'

const start = '2027-01-01'
const gap = '2027-01-02'
const restart = '2027-01-03'
const finish = (s: State, date: string) =>
  items(s, date).reduce((state, task) => record(state, date, task, task.target), s)

test('restart retains missed days in completion, per-task rates and streaks', () => {
  const s = finish(initial(), start)
  const next = closeRun(s, s.runs[0].id, restart, newRun(restart, 'hard75', restart))
  const a = historySummary(next, start)
  const b = historySummary(next, gap)
  assert.equal(a.done, 6)
  assert.equal(b.n, 6)
  assert.equal(b.started, false)
  assert.equal(a.n + b.n, 12)
  assert.equal(pct(a.done + b.done, a.n + b.n), 50)
  const diet = [start, gap].flatMap((d) => historyItems(next, d).filter((x) => x.task === 'diet'))
  assert.deepEqual(
    diet.map((x) => x.done),
    [true, false],
  )
  assert.equal(streak(finish(next, restart), restart), 1)
  assert.equal(hasPartialHistory(next, start, restart), false)
})

test('archived check-ins and empty slots are viewable but cannot be edited or closed again', () => {
  const s = finish(initial(), start)
  const archive = closeRun(s, s.runs[0].id, restart)
  for (const date of [start, gap]) {
    const rows = historyItems(archive, date)
    assert.equal(rows.length, 6)
    assert.equal(items(archive, date).length, 0)
    assert.equal(summary(archive, date).n, 0)
    assert.deepEqual(record(archive, date, rows[0], rows[0].done ? 0 : 1), archive)
  }
  assert.equal(historySummary(archive, restart).n, 0)
  assert.deepEqual(closeRun(archive, s.runs[0].id, '2027-01-09', newRun(restart, 'hard75', restart)), archive)
})

test('only the new run owns a restart day, while earlier same-day evidence survives', () => {
  const s = finish(initial(), restart)
  const next = closeRun(s, s.runs[0].id, restart, newRun(restart, 'hard75', restart))
  assert.equal(historySummary(next, restart).n, 6)
  assert.equal(historySummary(next, restart).done, 0)
  assert.equal(next.runs[1].days[restart].photo.done, true)
  assert.equal(next.runs[1].days[restart].water.count, 128)
})

test('legacy archives count only dates with a real task record and label just the affected periods', () => {
  const s = finish(initial(), start)
  const next = closeRun(s, s.runs[0].id, restart, newRun(restart, 'hard75', restart))
  delete next.runs[1].end
  assert.equal(historySummary(next, start).done, 6)
  assert.equal(historySummary(next, gap).n, 0)
  next.runs[1].days[gap] = {}
  assert.equal(historySummary(next, gap).n, 0)
  next.runs[1].days[gap] = { water: { count: 0 } }
  assert.equal(historySummary(next, gap).n, 6)
  assert.equal(hasPartialHistory(next, start, restart), true)
  assert.equal(hasPartialHistory(next, '2026-12-01', '2026-12-12'), false)
  assert.equal(hasPartialHistory(next, '2027-03-17', '2027-04-30'), false)
})

test('archiving after day 75 cannot extend the schedule or erase practice', () => {
  const s = initial()
  const next = closeRun(s, s.runs[0].id, '2027-03-20')
  assert.equal(historySummary(next, '2026-12-12').n, 0)
  assert.equal(historySummary(next, '2026-12-13').n, 6)
  assert.equal(historySummary(next, '2027-03-16').n, 6)
  assert.equal(historySummary(next, '2027-03-17').n, 0)
})

test('an archived Soft attempt preserves its rest alongside a live Hard attempt and a habit', () => {
  let s = initial()
  const soft = newRun(start, 'soft75', start)
  s.runs.push(soft)
  s.habits.push({
    id: 'walk',
    title: 'Walk',
    icon: 'move',
    start,
    kind: 'check',
    weekdays: [5],
    target: 1,
    unit: '',
    step: 1,
    logs: { [start]: 1 },
    archived: false,
  })
  const workout = items(s, start).find((x) => x.task === 'workout')!
  s = record(s, start, workout, 0, true)
  const next = closeRun(s, soft.id, restart)
  assert.equal(historySummary(next, start).n, 11)
  assert.equal(historySummary(next, start).done, 2)
  assert.equal(historySummary(next, gap).n, 10)
  assert.equal(historySummary(next, restart).n, 6)
  assert.equal(items(next, start).length, 7)
})
