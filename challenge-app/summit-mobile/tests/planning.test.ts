import assert from 'node:assert/strict'
import test from 'node:test'
import {
  backup,
  historySummary,
  initial,
  items,
  logHabit,
  runStats,
  streak,
  total,
  validate,
  week,
  type Habit,
  type State,
} from '../lib/model.ts'
import { encodeArchive, promote, readArchive } from '../lib/core/archive.ts'
import { pageName, visiblePages, type Page } from '../lib/core/notebook.ts'
import {
  emptyPlanner,
  finishFocus,
  focusLeft,
  pauseFocus,
  putTask,
  resumeFocus,
  startFocus,
  type DayTask,
} from '../lib/core/planner.ts'
import {
  changeBreak,
  milestones,
  plannerCsv,
  removePage,
  savePlanner,
  saveVision,
  writePage,
} from '../lib/core/planning.ts'
import { answerPrompt, emptyVision, putWish, saveSnapshot } from '../lib/core/vision.ts'

const day = '2027-01-01'
const next = '2027-01-02'
const later = '2027-01-03'
const task: DayTask = {
  id: 'draft',
  day,
  title: 'Draft outline',
  priority: 'high',
  tag: 'Writing',
  main: true,
  time: '12:00',
  goalId: 'publish',
  done: false,
  subtasks: [{ id: 'one', title: 'Read notes', done: false }],
}
const page: Page = { id: 'ideas', title: 'Ideas', body: 'First lines', revision: 0, updated: day }
const session = { id: 'focus', taskId: task.id, day, minutes: 25 }
const plan = () => putTask(emptyPlanner(), task, day)
function fixture(): State {
  const writing: Habit = {
    id: 'writing',
    title: 'Writing',
    start: day,
    kind: 'count',
    icon: 'pencil',
    unit: 'min',
    weekdays: week,
    step: 5,
    target: 30,
    logs: {},
    archived: false,
  }
  return {
    ...initial(),
    habits: [
      writing,
      { ...writing, id: 'publish', title: 'Publish', kind: 'total', target: 12, unit: 'essays', logs: {} },
    ],
  }
}
const restore = (s: State) => backup(JSON.stringify({ format: 'summit-' + s.version, data: s })).data

test('each planning feature promotes v3 on first write and a v4 backup retains the full record', () => {
  const s = fixture()
  s.runs[0].days[day] = { water: { count: 64 } }
  s.journal[day] = { note: 'Welcome to January', mood: 4 }
  const photos = { [s.runs[0].id + ':' + day]: 'data:image/png;base64,QQ==' }
  const vision = saveSnapshot(
    putWish(answerPrompt(emptyVision(), 'day', 'A walk at sunrise'), 'hike', 'Hike at dawn'),
    'winter',
    day,
  )
  const p = pauseFocus(startFocus(plan(), session, 0, day), 60000)
  for (const edited of [
    savePlanner(s, p),
    writePage(s, page, day),
    saveVision(s, vision),
    changeBreak(s, 'writing', next, true, day),
  ]) {
    assert.equal(restore(edited).version, 4)
    assert.deepEqual(edited.challenges, promote(s).challenges)
  }
  assert.equal(restore(s).version, 3)
  for (const extra of [
    { planner: p },
    { pages: [] },
    { vision },
    { journal: { [day]: { ...s.journal[day], rating: 9 } } },
  ]) {
    assert.throws(() => validate({ ...s, ...extra }))
  }

  const updated = changeBreak(
    writePage(saveVision(savePlanner(s, p), vision), page, day),
    'writing',
    next,
    true,
    day,
  )
  const archive = { format: 'summit-4' as const, data: promote(updated), photos }
  const encoded = encodeArchive(archive)
  const decoded = readArchive(encoded, 'America/Chicago')
  assert.deepEqual(decoded, archive)
  assert.deepEqual(decoded.data.runs, s.runs)
  assert.deepEqual(decoded.data.journal, s.journal)
  assert.deepEqual(decoded.data.habits, s.habits)
  assert.equal(focusLeft(decoded.data.planner!.timer!, 2000000), 24 * 60000)
  assert.throws(() => backup(encoded.replace('summit-4', 'summit-3')))
  assert.throws(() => restore({ ...updated, habits: updated.habits.filter((h) => h.id !== 'publish') }))
})

test('only confirmed focus adds minutes once, including across relaunches and manual corrections', () => {
  const s = logHabit(fixture(), day, 'writing', 5)
  const running = savePlanner(s, startFocus(plan(), session, 0, day))
  const paused = restore(savePlanner(running, pauseFocus(running.planner!, 60000)))
  const resumed = savePlanner(paused, resumeFocus(paused.planner!, 2000000))
  assert.equal(resumed.habits[0].logs[day], 5)
  assert.throws(() => finishFocus(resumed.planner!, session.id, 2100000, day, 'writing'))
  const finished = finishFocus(resumed.planner!, session.id, 3500000, next, 'writing')
  const saved = restore(savePlanner(resumed, finished))
  assert.deepEqual(saved.habits[0].logs, { [day]: 30 })
  assert.equal(items(saved, day).find((i) => i.habit?.id === 'writing')?.done, true)
  assert.equal(saved.planner!.tasks[0].done, false)
  assert.equal(milestones(saved, 'publish').done, 0)
  assert.deepEqual(saved.runs, s.runs)
  assert.equal(items(saved, day).filter((i) => i.run && i.done).length, 0)
  assert.equal(historySummary(saved, day).done, 1)
  assert.deepEqual(savePlanner(saved, finished).habits, saved.habits)
  const corrected = logHabit(saved, day, 'writing', 10)
  assert.equal(savePlanner(corrected, finished).habits[0].logs[day], 10)
  assert.throws(() => savePlanner(saved, plan()))
  assert.throws(() =>
    savePlanner(saved, { ...finished, sessions: [{ ...finished.sessions[0], minutes: 30 }] }),
  )

  const noCredit = finishFocus(resumed.planner!, session.id, 3500000, next)
  assert.deepEqual(savePlanner(resumed, noCredit).habits, s.habits)
  for (const habitId of ['publish', s.runs[0].id, 'workout1']) {
    const invalid = finishFocus(resumed.planner!, session.id, 3500000, next, habitId)
    assert.throws(() => savePlanner(resumed, invalid))
  }
})

test('rest removes one personal target, preserving a streak without awarding credit or changing 75 Hard', () => {
  const before = logHabit(logHabit(fixture(), day, 'writing', 30), later, 'writing', 30)
  const off = restore(changeBreak(before, 'writing', next, true, day))
  assert.equal(streak(before, later, before.habits[0]), 1)
  assert.equal(streak(off, later, off.habits[0]), 2)
  assert.deepEqual(historySummary(off, next), historySummary({ ...before, habits: [] }, next))
  assert.equal(historySummary(off, next).n, historySummary(before, next).n - 1)
  assert.deepEqual(logHabit(off, next, 'writing', 30).habits, before.habits)
  assert.deepEqual(off.runs, before.runs)
  assert.deepEqual(runStats(off.runs[0], later), runStats(before.runs[0], later))
  assert.throws(() => changeBreak(before, 'writing', day, true, day))
  assert.throws(() => changeBreak(before, 'writing', next, true, later))
  for (const id of ['publish', before.runs[0].id, 'workout1']) {
    assert.throws(() => changeBreak(before, id, next, true, day))
  }
  const restored = changeBreak(off, 'writing', next, false, later)
  assert.deepEqual(historySummary(restored, next), historySummary(before, next))
  assert.equal(streak(restored, later, restored.habits[0]), 1)
})

test('notebook preserves parent context in search and rejects stale edits, cycles, or orphaned pages', () => {
  const first = writePage(fixture(), page, day)
  const parent = first.pages![0]
  const child: Page = { ...page, id: 'child', parent: parent.id, title: '', body: 'Travel notes\nRoutes' }
  const nested = restore(writePage(first, child, day))
  const savedChild = nested.pages!.find((p) => p.id === child.id)!
  assert.equal(parent.revision, 1)
  assert.equal(pageName(savedChild), 'Travel notes')
  assert.deepEqual(visiblePages(nested.pages!, '  ROUTES  '), [parent, savedChild])
  assert.throws(() => removePage(nested, parent))
  assert.throws(() => writePage(nested, { ...page, id: 'grandchild', parent: child.id }, next))
  assert.throws(() => writePage(nested, { ...parent, parent: child.id }, next))
  assert.throws(() => restore({ ...nested, pages: [savedChild] }))
  assert.throws(() => restore({ ...nested, pages: [parent, parent] }))

  const updated = writePage(nested, { ...savedChild, body: 'Edited' }, next)
  const latest = updated.pages![0]
  assert.equal(latest.revision, 2)
  assert.equal(latest.updated, next)
  assert.throws(() => writePage(updated, savedChild, later))
  assert.throws(() => removePage(updated, savedChild))
  assert.deepEqual(removePage(removePage(updated, latest), parent).pages, [])
})

test('milestones choose the earliest open task without adding to goal totals and CSV separates each event', () => {
  const s = fixture()
  assert.deepEqual(plannerCsv(s), [])
  let p = finishFocus(startFocus(plan(), session, 0, day), session.id, 1500000, day)
  p = putTask(p, { ...task, done: true }, day)
  p = putTask(p, { ...task, day: later, id: 'publishTask', title: 'Publish' }, day)
  const edit = { ...task, day: next, id: 'edit', title: 'Edit' }
  p = putTask(p, edit, day)
  p = putTask(p, { ...task, title: 'Coffee break', id: 'coffee', goalId: undefined, main: false }, day)
  const saved = restore(changeBreak(savePlanner(s, p), 'writing', next, true, day))
  assert.deepEqual(milestones(saved, 'publish'), { done: 1, count: 3, next: edit })
  assert.equal(total(saved.habits[1], saved), 0)
  assert.deepEqual(plannerCsv(saved), [
    [day, 'Task', 'Draft outline', '1', 'check', '1', 'Done'],
    [later, 'Task', 'Publish', '0', 'check', '1', 'Open'],
    [next, 'Task', 'Edit', '0', 'check', '1', 'Open'],
    [day, 'Task', 'Coffee break', '0', 'check', '1', 'Open'],
    [day, 'Focus', 'Draft outline', '25', 'min', '', 'Logged'],
    [next, 'Personal', 'Writing', '', '', '', 'Planned rest'],
  ])
})
