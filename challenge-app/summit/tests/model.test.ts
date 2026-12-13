import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  backup,
  closeRun,
  dayComplete,
  initial,
  items,
  localDay,
  logHabit,
  newRun,
  pct,
  record,
  runStats,
  scheduled,
  streak,
  summary,
  total,
  validate,
  week,
} from '../lib/model.ts'
import type { Habit, Run, State } from '../lib/model.ts'
import { addDays } from '../lib/dates.ts'
import { buildBackup } from '../lib/backup.ts'
import { emptyState } from '../lib/types.ts'

const practice = '2026-12-31'
const start = '2027-01-01'
const second = '2027-01-02'
const friday = start
const monday = '2027-01-04'
const finalDay = '2027-03-16'
const after = '2027-03-17'
const plan = (...runs: Run[]): State => ({ ...initial(), runs })
const habit = (part: Partial<Habit> = {}): Habit => ({
  id: 'walk',
  title: 'Walk',
  start,
  kind: 'count',
  icon: 'move',
  target: 3,
  unit: 'miles',
  step: 0.25,
  weekdays: week,
  archived: false,
  logs: {},
  ...part,
})
const task = (state: State, date: string, key: string) => {
  const item = items(state, date).find((row) => row.task === key)
  assert.ok(item, key + ' missing on ' + date)
  return item
}
const finish = (state: State, date: string) =>
  items(state, date).reduce((s, item) => record(s, date, item, item.target), state)

test('local rollover uses the prior calendar date right up to the chosen hour', () => {
  assert.equal(localDay(4, new Date(2027, 0, 1, 3, 59, 59)), practice)
  assert.equal(localDay(4, new Date(2027, 0, 1, 4, 0)), start)
  assert.equal(localDay(0, new Date(2027, 0, 1, 0, 0)), start)
  assert.equal(localDay(4, new Date(2028, 2, 1, 1, 30)), '2028-02-29')
})

test('practice has its own check-ins and cannot credit or fail the official run', () => {
  const state = plan(newRun(start, 'hard75', practice))
  assert.equal(items(state, '2026-12-30').length, 0)
  const practiced = finish(state, practice)
  const run = practiced.runs[0]
  assert.equal(runStats(run, practice).practice, true)
  assert.equal(dayComplete(run, practice), true)
  assert.equal(summary(practiced, practice).full, true)
  assert.equal(runStats(run, start).day, 1)
  assert.equal(runStats(run, start).practice, false)
  assert.equal(runStats(run, start).done, 0)
  assert.equal(runStats(state.runs[0], start).fail, null)
  assert.equal(summary(practiced, start).done, 0)
  assert.equal(runStats(run, second).fail, 1)
  assert.equal(runStats(finish(practiced, start).runs[0], second).done, 1)
  assert.deepEqual(state.runs[0].days, {})
})

test('75 successful days earn a win and practice cannot replace a miss', () => {
  let state = plan(newRun(start, 'hard75', practice))
  state = finish(state, practice)
  for (let i = 0; i < 74; i++) state = finish(state, addDays(start, i))
  assert.equal(runStats(state.runs[0], after).done, 74)
  assert.equal(runStats(state.runs[0], after).win, false)
  assert.equal(runStats(state.runs[0], after).fail, 75)
  state = finish(state, finalDay)
  assert.equal(runStats(state.runs[0], finalDay).ended, false)
  assert.equal(runStats(state.runs[0], after).win, true)
  assert.equal(runStats(state.runs[0], after).ended, true)
  assert.equal(items(state, after).length, 0)
})

test('a partial water entry starts the day but does not mark the task done', () => {
  const state = plan(newRun(start, 'hard75', start))
  const water = task(state, start, 'water')
  assert.equal(water.step, 8)
  const partial = record(state, start, water, 120)
  assert.deepEqual(summary(partial, start), { done: 0, n: 6, rate: 0, full: false, started: true })
  const complete = record(partial, start, water, 128)
  assert.equal(summary(complete, start).done, 1)
  assert.equal(summary(record(complete, start, water, 0), start).started, false)
  assert.equal(pct(999, 1000), 99)
  assert.equal(pct(0, 0), 0)
  assert.equal(pct(110, 100), 100)
})

test('75 Soft practice rest leaves official recovery available within the same week', () => {
  const state = plan(newRun(start, 'soft75', practice))
  const rested = record(state, practice, task(state, practice, 'workout'), 0, true)
  assert.equal(task(rested, practice, 'workout').rest, true)
  assert.equal(task(rested, start, 'workout').canRest, true)
})

test('weekly rest limit holds even for a stale task card, undo and Monday reset', () => {
  const state = plan(newRun(start, 'soft75', start))
  const stale = task(state, second, 'workout')
  const rested = record(state, start, task(state, start, 'workout'), 0, true)
  assert.equal(runStats(rested.runs[0], second).strict, false)
  assert.equal(task(rested, start, 'workout').done, true)
  assert.equal(task(rested, second, 'workout').canRest, false)
  assert.equal(task(record(rested, second, stale, 0, true), second, 'workout').done, false)
  assert.equal(task(rested, monday, 'workout').canRest, true)
  const undone = record(rested, start, task(rested, start, 'workout'), 0)
  assert.equal(task(undone, start, 'workout').done, false)
  assert.equal(task(undone, second, 'workout').canRest, true)
})

test('restarting preserves the previous run and check-ins with a fresh instance ID', () => {
  const state = finish(plan(newRun(start, 'hard75', start)), start)
  const original = state.runs[0]
  const fresh = newRun(second, 'hard75', second)
  const next = closeRun(state, original.id, second, fresh)
  assert.equal(next.runs.length, 2)
  const archived = next.runs.find((run) => run.id === original.id)!
  assert.equal(archived.archived, true)
  assert.equal(archived.end, second)
  assert.deepEqual(archived.days, original.days)
  assert.equal(dayComplete(archived, start), true)
  assert.notEqual(fresh.id, original.id)
  assert.equal(runStats(fresh, second).done, 0)
  assert.equal(original.archived, false)
})

test('a scheduled habit only accepts inclusive dates and skips rest days for streaks', () => {
  const h = habit({ weekdays: [1, 5], end: '2027-01-08' })
  const state = { ...plan(), habits: [h] }
  assert.equal(scheduled(h, '2026-12-28'), false)
  assert.equal(scheduled(h, friday), true)
  assert.equal(scheduled(h, second), false)
  assert.equal(scheduled(h, '2027-01-08'), true)
  assert.equal(scheduled(h, '2027-01-11'), false)
  assert.deepEqual(logHabit(state, second, h.id, 3), state)
  const once = logHabit(state, friday, h.id, 3)
  assert.equal(streak(once, monday, once.habits[0]), 1)
  assert.equal(streak(once, '2027-01-05', once.habits[0]), 0)
  const twice = logHabit(once, monday, h.id, 3)
  assert.equal(streak(twice, '2027-01-05', twice.habits[0]), 2)
  assert.equal(streak(twice, '2027-01-05'), 2)
  assert.equal(items(twice, second).length, 0)
})

test('invalid log values and writes to archived habits leave history unchanged', () => {
  const h = habit({ logs: { [start]: 3 } })
  const state = { ...plan(), habits: [h] }
  for (const bad of [-1, NaN, Infinity, 1e13]) {
    assert.deepEqual(record(state, start, items(state, start)[0], bad), state)
    assert.deepEqual(logHabit(state, start, h.id, bad), state)
  }
  const archived = { ...state, habits: [{ ...h, archived: true }] }
  assert.deepEqual(logHabit(archived, start, h.id, 0), archived)
  assert.deepEqual(logHabit(archived, second, h.id, 3), archived)
})

test('linked yearly goals include only the requested window and stay out of the daily checklist', () => {
  const h = habit({
    start: practice,
    logs: { [practice]: 50, [start]: 1.25, [second]: 2.5, [monday]: 7 },
  })
  const goal = habit({
    id: 'year',
    kind: 'total',
    target: 100,
    end: second,
    linked: h.id,
    logs: { [start]: 0.2 },
  })
  const state = { ...plan(), habits: [h, goal] }
  assert.deepEqual(
    items(state, start).map((i) => i.key),
    [h.id],
  )
  assert.equal(total(goal, state, practice), 0)
  assert.equal(total(goal, state, start), 1.45)
  assert.equal(total(goal, state), 3.95)
  const updated = logHabit(state, start, h.id, 2)
  assert.equal(total(goal, updated), 4.7)
  assert.equal(total(goal, state), 3.95)
})

test('old 75 Hard v1 and multi-challenge v2 backups migrate into a usable Summit plan', () => {
  const old = backup(
    JSON.stringify({ startDate: start, days: { [start]: { workout1: true, waterOz: 40 } } }),
  )
  assert.equal(old.data.version, 3)
  assert.equal(task(old.data, start, 'water').value, 40)
  assert.equal(task(old.data, start, 'workout1').done, true)
  const v2 = emptyState()
  const run = newRun(start, 'soft75', start)
  v2.instances[run.id] = run
  v2.goals.push({
    id: 'a',
    name: 'Read',
    emoji: '📚',
    createdDate: start,
    archived: false,
    days: { [start]: true },
  })
  const { data } = backup(JSON.stringify(buildBackup(v2, {})))
  assert.equal(data.runs.length, 1)
  assert.equal(data.runs[0].defId, 'soft75')
  assert.equal(data.habits[0].kind, 'check')
  assert.equal(data.habits[0].logs[start], 1)
  assert.equal(summary(data, start).done, 1)
})

test('Summit backups round-trip history and reject invalid schedules, identifiers or photos', () => {
  const state = finish(plan(newRun(start, 'hard75', practice)), start)
  state.habits.push(habit())
  state.journal[start] = { note: 'A good start', mood: 4 }
  const key = state.runs[0].id + ':' + start
  const photos = {
    [key]:
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+kLioAAAAASUVORK5CYII=',
  }
  const raw = { format: 'summit-3', data: state, photos }
  assert.deepEqual(backup(JSON.stringify(raw)), { data: validate(state), photos })
  assert.throws(() =>
    backup(JSON.stringify({ ...raw, photos: { [key]: 'data:text/html;base64,QQ==' } })),
  )
  for (const bad of [
    { rollover: 7 },
    { habits: [habit(), habit()] },
    { habits: [habit({ id: state.runs[0].id })] },
    { habits: [habit({ weekdays: [] })] },
    { habits: [habit({ start: '2027-02-29' })] },
    { habits: [habit({ end: practice })] },
    { habits: [habit({ target: 0 })] },
    { habits: [habit({ logs: { [start]: -1 } })] },
    { habits: [habit({ id: '__proto__' })] },
  ])
    assert.throws(() => backup(JSON.stringify({ ...raw, data: { ...state, ...bad } })))
})

test('year targets can link to challenge tasks without counting practice or duplicate attempts', () => {
  const state = finish(finish(plan(newRun(start, 'hard75', practice)), practice), start)
  const retry = finish(closeRun(state, state.runs[0].id, start, newRun(start, 'hard75', start)), start)
  for (const [field, n] of Object.entries({
    workouts: 2,
    minutes: 90,
    outdoor: 1,
    diet: 1,
    read: 10,
    water: 128,
    complete: 1,
  })) {
    const g = habit({ id: 'count', kind: 'total', start: practice, linked: '75:' + field })
    assert.equal(total(g, retry, practice), 0)
    assert.equal(total(g, retry, start), n)
  }
})

test('the 2027 plan starts with an empty practice log, no custom goals, and a fixed 75-day window', () => {
  const s = validate(initial())
  assert.equal(s.habits.length, 0)
  assert.equal(s.runs[0].startDate, start)
  assert.equal(runStats(s.runs[0], finalDay).day, 75)
  assert.equal(summary(s, '2026-12-13').n, 6)
  assert.equal(summary(s, '2026-12-13').done, 0)
  assert.equal(summary(s, start).n, 6)
})
