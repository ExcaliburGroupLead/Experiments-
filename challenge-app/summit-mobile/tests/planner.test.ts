import test from 'node:test'
import assert from 'node:assert/strict'
import {
  emptyPlanner,
  parseQuick,
  plannerSchema,
  putTask,
  removeTask,
  setBreak,
  tasksFor,
  focusLeft,
  startFocus,
  cancelFocus,
  finishFocus,
  pauseFocus,
  resumeFocus,
  focusMinutes,
  habitMinutes,
  eligibleMinuteHabit,
  isMinuteHabit,
  verifyPlanner,
  type DayTask,
  type FocusSession,
} from '../lib/core/planner.ts'

const today = '2027-01-01'
const tomorrow = '2027-01-02'
const example: DayTask = {
  id: 'main',
  day: today,
  title: 'Outline essay',
  priority: 'normal',
  tag: 'Writing',
  time: '14:30',
  main: true,
  done: false,
  subtasks: [
    { id: 'first', title: 'Open notes', done: false },
    { id: 'last', title: 'Draft heading', done: false },
  ],
  goalId: 'publish',
}
const session: FocusSession = { id: 'session', day: today, taskId: 'main', minutes: 25, habitId: 'writing' }
const seed = () => putTask(emptyPlanner(), example, today)
const writing = {
  id: 'writing',
  kind: 'count' as const,
  unit: 'minutes',
  archived: false,
  start: today,
  weekdays: [5, 6],
  logs: {},
}
const publish = { ...writing, id: 'publish', kind: 'total' as const, unit: 'articles' }

test('quick add parses an explicit calendar anchor and local clock without swallowing amounts or invalid times', () => {
  assert.deepEqual(parseQuick('Call Mom tomorrow at 3pm', today), {
    title: 'Call Mom',
    day: tomorrow,
    time: '15:00',
  })
  assert.deepEqual(parseQuick('Draft outline', tomorrow, today), { title: 'Draft outline', day: tomorrow })
  assert.deepEqual(parseQuick('Draft outline today', tomorrow, today), { title: 'Draft outline', day: today })
  assert.deepEqual(parseQuick('Meet Priya on Monday at 12:15 PM', today), {
    title: 'Meet Priya',
    day: '2027-01-04',
    time: '12:15',
  })
  assert.deepEqual(parseQuick('Bank deposit in 2 days 09:05', '2026-12-31'), {
    title: 'Bank deposit',
    day: tomorrow,
    time: '09:05',
  })
  assert.deepEqual(parseQuick('Read 12 pages on 2028-02-29 12 am', today), {
    title: 'Read 12 pages',
    day: '2028-02-29',
    time: '00:00',
  })
  assert.deepEqual(parseQuick('Submit draft next Friday by 9:30 AM', today), {
    title: 'Submit draft',
    day: '2027-01-08',
    time: '09:30',
  })
  assert.deepEqual(parseQuick('Read 15 pages', today), { title: 'Read 15 pages', day: today })
  assert.deepEqual(parseQuick('Practice at 13pm', today), { title: 'Practice at 13pm', day: today })
  assert.deepEqual(parseQuick('Plan 2027-02-29 25:00', today), { title: 'Plan 2027-02-29 25:00', day: today })
})

test('one main task per date, independent subtasks and other dates, deterministic priority ordering', () => {
  const first = seed()
  const future = putTask(first, { ...example, id: 'next', day: tomorrow }, today)
  let p = putTask(future, { ...example, id: 'new', time: '21:30' }, today)
  assert.deepEqual(
    tasksFor(p, today).map((t) => t.id),
    ['new', 'main'],
  )
  assert.equal(tasksFor(p, tomorrow)[0].main, true)
  assert.equal(first.tasks[0].main, true)
  assert.equal(p.tasks.find((t) => t.id === 'main')?.main, false)
  p = putTask(p, { ...example, id: 'urgent', priority: 'high', main: false }, today)
  assert.deepEqual(
    tasksFor(p, today).map((t) => t.id),
    ['new', 'urgent', 'main'],
  )
  const withStep = putTask(
    p,
    { ...example, subtasks: example.subtasks.map((x) => ({ ...x, done: true })) },
    today,
  )
  assert.equal(tasksFor(withStep, today)[0].done, false)
  assert.deepEqual(
    tasksFor(withStep, today)[0].subtasks.map((x) => x.id),
    ['first', 'last'],
  )
  assert.equal(removeTask(withStep, 'new').tasks.length, 3)
  assert.throws(() => putTask(p, { ...example, day: tomorrow, done: true }, today))
  assert.throws(() =>
    putTask(p, { ...example, day: tomorrow, subtasks: [{ ...example.subtasks[0], done: true }] }, today),
  )
})

test('strict reader rejects malformed records, duplicate slots, broken links and impossible dates', () => {
  const p = seed()
  for (const edit of [
    { title: ' ' },
    { extra: true },
    { id: '__proto__' },
    { id: 'a:b' },
    { id: 'constructor' },
    { time: '15:70' },
    { day: '2027-02-29' },
    { subtasks: [example.subtasks[0], example.subtasks[0]] },
  ]) {
    assert.throws(() => plannerSchema.parse({ ...p, tasks: [{ ...example, ...edit }] }))
  }
  assert.throws(() => plannerSchema.parse({ ...p, tasks: [example, example] }))
  assert.throws(() => plannerSchema.parse({ ...p, tasks: [example, { ...example, id: 'other' }] }))
  assert.throws(() => plannerSchema.parse({ ...p, sessions: [session, session] }))
  assert.throws(() => plannerSchema.parse({ ...p, sessions: [{ ...session, taskId: 'unknown' }] }))
  assert.throws(() => plannerSchema.parse({ ...p, sessions: [{ ...session, minutes: 14 }] }))
  assert.throws(() =>
    plannerSchema.parse({ ...p, breaks: Array(2).fill({ day: today, habitId: 'writing' }) }),
  )
  assert.throws(() => verifyPlanner(p, [writing]))
  verifyPlanner(p, [writing, publish])
})

test('a pause, relaunch and midnight rollover preserve the focus session and avoid crediting twice', () => {
  const p = seed(),
    t = 2000
  const work = startFocus(p, session, t, today)
  assert.equal(focusLeft(work.timer!, t - 1000), 25 * 60000)
  assert.equal(focusLeft(work.timer!, t + 60000), 24 * 60000)
  assert.throws(() => finishFocus(work, session.id, t + 60000, today))
  const paused = plannerSchema.parse(JSON.parse(JSON.stringify(pauseFocus(work, t + 60000))))
  assert.equal(focusLeft(paused.timer!, t + 2000000), 24 * 60000)
  const resumed = resumeFocus(paused, t + 2000000)
  const finish = t + 2000000 + 24 * 60000
  assert.equal(focusLeft(resumed.timer!, finish), 0)
  assert.throws(() => finishFocus(resumed, 'different', finish, tomorrow))
  const done = finishFocus(resumed, session.id, finish, tomorrow)
  assert.equal(done.timer, undefined)
  assert.equal(done.tasks[0].done, false)
  assert.deepEqual(done.sessions, [session])
  assert.equal(focusMinutes(done, 'main'), 25)
  assert.equal(habitMinutes(done, 'writing', today), 25)
  assert.equal(habitMinutes(done, 'writing', tomorrow), 0)
  assert.equal(finishFocus(done, session.id, finish, tomorrow), done)
  assert.throws(() => removeTask(done, 'main'))
  assert.throws(() => startFocus(done, session, t, today))
  assert.throws(() => plannerSchema.parse({ ...done, timer: work.timer }))
})

test('cancellation and changed destinations leave unconfirmed work uncredited', () => {
  const p = seed(),
    t = 1000
  const work = startFocus(p, session, t, today)
  assert.equal(cancelFocus(work, 'outdated'), work)
  assert.equal(pauseFocus(work, t + 1200, 'outdated'), work)
  assert.throws(() => plannerSchema.parse({ ...work, timer: { ...work.timer, remainingMs: 1500001 } }))
  assert.throws(() =>
    verifyPlanner({ ...work, timer: { ...work.timer!, habitId: 'publish' } }, [writing, publish]),
  )
  assert.throws(() => removeTask(work, 'main'))
  assert.throws(() => putTask(work, { ...example, day: tomorrow }, today))
  assert.throws(() => startFocus(p, { ...session, minutes: 31.5 }, t, today))
  assert.throws(() => startFocus(p, { ...session, day: tomorrow }, t, today))
  assert.throws(() => startFocus(p, session, t, tomorrow))
  assert.throws(() => startFocus(work, { ...session, id: 'second' }, t, today))
  assert.deepEqual(cancelFocus(work, session.id), p)
  assert.throws(() => finishFocus(p, session.id, t + 1500000, today))
  const detached = finishFocus(work, session.id, t + 1500000, today, null)
  assert.equal(habitMinutes(detached, 'writing', today), 0)
  assert.equal(focusMinutes(detached, 'main'), 25)
  const again = startFocus(detached, { ...session, id: 'fresh', habitId: undefined }, t, today)
  const twice = finishFocus(again, 'fresh', t + 1500000, today, 'writing')
  assert.equal(habitMinutes(twice, 'writing', today), 25)
  assert.equal(focusMinutes(twice, 'main'), 50)
  assert.equal(finishFocus(twice, session.id, t + 1500000, today), twice)
})

test('planned days off exclude only recurring habits and cannot overwrite evidence', () => {
  const p = seed()
  assert.ok(isMinuteHabit({ ...writing, unit: 'MiN' }))
  assert.ok(!isMinuteHabit({ ...writing, unit: 'hours' }))
  assert.ok(!isMinuteHabit({ ...writing, archived: true }))
  assert.ok(eligibleMinuteHabit(writing, today, p))
  assert.ok(!eligibleMinuteHabit(writing, '2027-01-03', p))
  const rest = setBreak(p, 'writing', today, true, today)
  assert.throws(() => setBreak(startFocus(p, session, 0, today), 'writing', today, true, today))
  assert.ok(!eligibleMinuteHabit(writing, today, rest))
  assert.deepEqual(setBreak(rest, 'writing', today, false, tomorrow), p)
  assert.throws(() => setBreak(p, 'writing', today, true, tomorrow))
  assert.equal(setBreak(rest, 'writing', today, true, today), rest)
  verifyPlanner(rest, [writing, publish])
  assert.throws(() => verifyPlanner(rest, [{ ...writing, logs: { [today]: 2 } }, publish]))
  assert.throws(() => verifyPlanner(setBreak(p, 'publish', today, true, today), [writing, publish]))
  assert.throws(() => verifyPlanner(setBreak(p, 'not-a-habit', today, true, today), [writing, publish]))
  const done = finishFocus(startFocus(p, session, 0, today), session.id, 1500000, today)
  assert.throws(() => setBreak(done, 'writing', today, true, today))
  verifyPlanner(done, [{ ...writing, archived: true }, publish])
  assert.throws(() => verifyPlanner(done, [{ ...writing, unit: 'minutes and hours' }, publish]))
})
