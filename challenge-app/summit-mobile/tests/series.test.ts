import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, week, validate, total, logHabit, historySummary, backup, type Habit } from '../lib/model.ts'
import { promote, encodeArchive } from '../lib/core/archive.ts'
import { accepts } from '../lib/core/activity.ts'
import {
  emptyPlanner,
  plannerSchema,
  putTask,
  removeTask,
  startFocus,
  finishFocus,
  type DayTask,
} from '../lib/core/planner.ts'
import { milestones, savePlanner } from '../lib/core/planning.ts'
import { createSeries, repeatDates, editSeries, removeSeries, removableCount } from '../lib/core/series.ts'
import { rewards } from '../lib/core/rewards.ts'

const now = '2027-01-01'
const task: DayTask = {
  id: 'outline',
  day: now,
  title: 'Write',
  tag: 'book',
  time: '09:00',
  done: false,
  main: true,
  priority: 'high',
  goalId: 'book',
  subtasks: [{ id: 'step', title: 'Start the draft', done: false }],
}
const goal: Habit = {
  id: 'book',
  title: 'Finish the book',
  kind: 'total',
  icon: 'book',
  start: now,
  weekdays: week,
  unit: 'milestones',
  target: 1,
  step: 1,
  logs: {},
  milestoneGoal: true,
  archived: false,
}
function ids() {
  let i = 0
  return () => 'item-' + ++i
}
const series = () => createSeries(emptyPlanner(), task, now, 'daily', 5, ids())
const seed = () => promote({ ...initial(), habits: [goal] })

test('repeat dates use local calendar days, weekdays, leap years and the original month anchor', () => {
  assert.deepEqual(repeatDates('2027-03-13', 'daily', 3), ['2027-03-13', '2027-03-14', '2027-03-15'])
  assert.deepEqual(repeatDates('2027-11-05', 'weekdays', 3), ['2027-11-05', '2027-11-08', '2027-11-09'])
  assert.deepEqual(repeatDates('2027-12-25', 'weekly', 3), ['2027-12-25', '2028-01-01', '2028-01-08'])
  assert.deepEqual(repeatDates('2028-01-31', 'monthly', 4), [
    '2028-01-31',
    '2028-02-29',
    '2028-03-31',
    '2028-04-30',
  ])
  assert.deepEqual(repeatDates('2027-01-30', 'monthly', 3), ['2027-01-30', '2027-02-28', '2027-03-30'])
  assert.equal(repeatDates(now, 'daily', 365).at(-1), '2027-12-31')
})
test('invalid or oversized dates, counts, past starts and collisions never partially commit', () => {
  const p = emptyPlanner()
  for (const n of [1, -3, 2.5, 366, NaN, Infinity])
    assert.throws(() => createSeries(p, task, now, 'weekly', n, ids()))
  assert.throws(() => repeatDates('2027-01-02', 'weekdays', 3))
  assert.throws(() => repeatDates('2027-02-30', 'monthly', 3))
  assert.throws(() => repeatDates('2199-12-31', 'daily', 2))
  assert.throws(() => createSeries(p, task, '2027-01-02', 'daily', 2, ids()))
  assert.throws(() => createSeries(p, { ...task, done: true }, now, 'daily', 2, ids()))
  assert.throws(() => createSeries(p, task, now, 'weekly', 3, () => task.id))
  assert.deepEqual(p, emptyPlanner())
})
test('copies get unique identities, retain existing main tasks on later dates and never copy completion', () => {
  const original = putTask(emptyPlanner(), { ...task, id: 'existing', day: '2027-01-02' }, now)
  const p = createSeries(original, task, now, 'daily', 3, ids())
  const [, a, b, c] = p.tasks
  assert.equal(a.main, true)
  assert.equal(b.main, false)
  assert.equal(c.main, true)
  assert.equal(p.tasks[0].main, true)
  assert.equal(a.series!.id, b.series!.id)
  assert.notEqual(a.subtasks[0].id, b.subtasks[0].id)
  const checked = putTask(p, { ...a, done: true, subtasks: [{ ...a.subtasks[0], done: true }] }, now)
  assert.ok(checked.tasks.slice(2).every((t) => !t.done && !t.subtasks[0].done))
  assert.throws(() => putTask(p, { ...b, done: true }, now))
  assert.equal(original.tasks.length, 1)
})
test('one-off moves keep the series order and editing later copies only propagates changed metadata', () => {
  const p = series()
  const [a, b, c, d] = p.tasks
  const moved = putTask(p, { ...c, day: '2027-01-19', tag: 'vacation', main: false }, now)
  const update = editSeries(moved, { ...b, title: 'Revise', time: undefined, main: false, subtasks: [] }, now)
  assert.deepEqual(update.tasks[0], a)
  assert.equal(update.tasks[1].subtasks.length, 0)
  assert.equal(update.tasks[2].title, 'Revise')
  assert.equal(update.tasks[2].day, '2027-01-19')
  assert.equal(update.tasks[2].time, undefined)
  assert.equal(update.tasks[2].tag, 'vacation')
  assert.equal(update.tasks[2].main, false)
  assert.deepEqual(update.tasks[3].subtasks, d.subtasks)
  assert.equal(update.tasks[3].main, true)
  assert.equal(update.tasks[3].day, d.day)
  assert.deepEqual(
    removeTask(update, c.id).tasks.map((x) => x.id),
    [a.id, b.id, d.id, p.tasks[4].id],
  )
  assert.equal(removableCount(update, d.id, now), 2)
  assert.throws(() => editSeries(moved, b, '2027-01-04'))
  assert.equal(removableCount(update, a.id, '2027-01-02'), 0)
})
test('bulk changes preserve finished, partially checked, timed and previously focused tasks', () => {
  const p = series()
  // Five occurrences are due on the same day after independent reschedules.
  const [a, b, c, d, e] = p.tasks
  const q = plannerSchema.parse({
    ...p,
    tasks: [
      a,
      { ...b, done: true, day: now, main: false },
      { ...c, day: now, main: false, subtasks: [{ ...c.subtasks[0], done: true }] },
      { ...d, day: now, main: false },
      { ...e, day: now, main: false },
    ],
  })
  const session = { taskId: d.id, id: 'first', day: now, minutes: 25 }
  const finished = finishFocus(startFocus(q, session, 0, now), session.id, 25 * 60000, now)
  const active = startFocus(finished, { ...session, taskId: e.id, id: 'last' }, 25 * 60000, now)
  const revised = editSeries(active, { ...a, title: 'Final review' }, now)
  assert.deepEqual(revised.tasks.slice(1), active.tasks.slice(1))
  assert.equal(removableCount(active, a.id, now), 1)
  const result = removeSeries(active, a.id, now)
  assert.deepEqual(result.tasks, active.tasks.slice(1))
  assert.deepEqual(result.timer, active.timer)
  assert.deepEqual(result.sessions, active.sessions)
  assert.equal(removableCount(active, b.id, now), 0)
  assert.throws(() => removeSeries(active, c.id, now))
  assert.doesNotThrow(() => plannerSchema.parse(result))
})
test('a milestone goal is driven only by checked tasks and never creates numeric or 75 Hard activity', () => {
  const p = series()
  const s = validate(savePlanner(seed(), p))
  assert.equal(milestones(s, goal.id).count, 5)
  assert.equal(total(goal, s), 0)
  assert.equal(logHabit(s, now, goal.id, 4), s)
  assert.equal(accepts(goal, now, 'milestones'), false)
  const complete = savePlanner(s, putTask(p, { ...p.tasks[0], done: true }, now))
  assert.equal(total(goal, complete, now), 1)
  assert.equal(total(goal, complete, '2026-12-31'), 0)
  assert.equal(milestones(complete, goal.id).done, 1)
  assert.equal(milestones(complete, goal.id).next?.day, '2027-01-02')
  assert.deepEqual(historySummary(s, now), historySummary(complete, now))
  assert.equal(rewards(complete, now).xp, 10)
  const cleared = savePlanner(complete, removeSeries(complete.planner!, p.tasks[1].id, now))
  assert.equal(milestones(cleared, goal.id).count, 1)
  assert.equal(milestones(cleared, goal.id).done, 1)
  assert.equal(total({ ...goal, milestoneGoal: undefined, unit: 'pages', target: 50 }, complete), 0)
  assert.deepEqual(s.runs, cleared.runs)
})
test('large schedules round-trip through the v4 backup, while broken series and fake counters are rejected', () => {
  const p = createSeries(emptyPlanner(), task, now, 'daily', 365, ids())
  const s = promote(savePlanner(seed(), p))
  const bytes = encodeArchive({ format: 'summit-4', data: s, photos: {} })
  const restored = backup(bytes).data
  assert.deepEqual(restored.planner, p)
  assert.deepEqual(restored.habits, s.habits)
  assert.throws(() => validate({ ...initial(), habits: [goal] }))
  for (const changes of [
    { logs: { [now]: 1 } },
    { target: 3 },
    { unit: 'hours' },
    { kind: 'count' },
    { linked: '75:read' },
  ]) {
    assert.throws(() => validate({ ...s, habits: [{ ...goal, ...changes }] }))
  }
  const [a, b] = p.tasks
  assert.throws(() => validate({ ...s, planner: { ...p, tasks: [a, { ...b, series: a.series }] } }))
  assert.throws(() =>
    validate({ ...s, planner: { ...p, tasks: [a, { ...b, series: { ...b.series, cadence: 'weekly' } }] } }),
  )
})
