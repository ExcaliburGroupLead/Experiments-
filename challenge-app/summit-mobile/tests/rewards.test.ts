import test from 'node:test'
import assert from 'node:assert/strict'
import { addDays } from '../lib/dates.ts'
import { closeRun, initial, items, newRun, record, validate, week, type State } from '../lib/model.ts'
import { encodeArchive, promote, readArchive } from '../lib/core/archive.ts'
import { freezePlan, template } from '../lib/core/plan.ts'
import { startPlan, logEntry, retire } from '../lib/core/tracker.ts'
import { rewards } from '../lib/core/rewards.ts'
import { plannerSchema } from '../lib/core/planner.ts'

const day = '2027-01-01'
const finish = (s: State, d: string) => items(s, d).reduce((v, t) => record(v, d, t, t.target), s)
test('empty records, blank reflections, rest alone, partial counts and future entries never earn points', () => {
  let s = initial()
  s.runs = [newRun(day, 'soft75', day)]
  s.runs[0].days[day] = { workout: { rest: true }, water: { count: 1 } }
  s.journal[day] = { note: '   ', mood: 0 }
  const tomorrow = addDays(day, 1)
  s.journal[tomorrow] = { note: 'Done', mood: 2 }
  s = finish(s, tomorrow)
  const r = rewards(s, day)
  assert.equal(r.xp, 0)
  assert.equal(r.monthly.best, undefined)
  assert.equal(r.unlocked, 0)
  assert.equal(r.next.title, 'First step')
  assert.equal(rewards(s, tomorrow).xp, 20)
})
test('practice and archives retain active days while only eligible dates earn program credit', () => {
  const practice = '2026-12-31'
  let s = finish(finish(initial(), practice), day)
  s = closeRun(s, s.runs[0].id, day, newRun(day, 'hard75', day))
  const r = rewards(s, day)
  assert.equal(r.xp, 10)
  assert.equal(r.badges.find((x) => x.title === 'Complete day')?.earned, false)
  assert.equal(r.monthly.current, 0)
  assert.equal(r.monthly.best, 10)
  s = finish(s, day)
  const after = rewards(s, day)
  assert.equal(after.xp, 25)
  assert.equal(after.today, 15)
  assert.equal(after.badges.find((x) => x.title === 'Complete day')?.earned, true)
  assert.equal(after.monthly.recordText, 'New monthly best!')
})
test('one linked walk and its frozen archive copies award a single active day, edits recalculate', () => {
  let s = initial()
  s.habits.push({
    id: 'g',
    kind: 'total',
    title: 'Move',
    icon: 'move',
    target: 100,
    unit: 'sessions',
    weekdays: week,
    start: day,
    step: 1,
    logs: {},
    archived: false,
  })
  for (const id of ['a1', 'a2'])
    s = startPlan(s, freezePlan(template('walk28'), day, id, 'America/Chicago', 0))
  s = logEntry(s, 'a1', 'walk', day, 47, ['goal:g', 'task:a2:walk', 'outdoor:' + s.runs[0].id], day)
  assert.equal(rewards(s, day).xp, 10)
  const reduced = logEntry(s, 'a1', 'walk', day, 15, ['goal:g'], day)
  assert.equal(rewards(reduced, day).xp, 0)
  const archived = retire(s, 'a2', day)
  assert.equal(rewards(archived, day).xp, 10)
})
test('points cap at 20 per day and do not grant a level twice on a replay', () => {
  let s = initial()
  const end = addDays(day, 4)
  for (let i = 0; i < 5; i++) {
    const d = addDays(day, i)
    s = finish(s, d)
    s.journal[d] = { note: 'Good day', mood: 5 }
  }
  const before = JSON.stringify(s)
  const r = rewards(s, end)
  assert.equal(r.today, 20)
  assert.equal(r.xp, 100)
  assert.equal(r.level, 2)
  assert.equal(r.progress, 0)
  assert.deepEqual(r, rewards(s, end))
  assert.equal(JSON.stringify(s), before)
})
test('focus, tasks and linked habits share a daily award while badges track distinct actions', () => {
  const s = promote(initial())
  const tasks = [0, 1, 2].map((i) => ({
    id: 't' + i,
    day: addDays(day, i),
    main: true,
    done: true,
    priority: 'high',
    tag: '',
    subtasks: [],
    title: 'Study',
  }))
  const sessions = [0, 1, 2, 3, 4].map((i) => ({
    id: 's' + i,
    day,
    taskId: tasks[0].id,
    minutes: 15,
    habitId: 'study',
  }))
  s.planner = plannerSchema.parse({ tasks, sessions, breaks: [] })
  s.habits.push({
    id: 'study',
    kind: 'count',
    title: 'Study',
    unit: 'min',
    icon: 'move',
    step: 5,
    target: 30,
    weekdays: week,
    start: day,
    archived: false,
    logs: { [day]: 75 },
  })
  s.journal[day] = { note: '', mood: 0, rating: 7 }
  const now = rewards(validate(s), day)
  assert.equal(now.xp, 15)
  assert.equal(now.badges.find((x) => x.title === 'Top priority')?.progress, 1)
  assert.equal(now.badges.find((x) => x.title === 'Deep focus')?.earned, true)
  const later = rewards(s, addDays(day, 2))
  assert.equal(later.xp, 35)
  assert.equal(later.badges.find((x) => x.title === 'Top priority')?.earned, true)
})
test('rating-only entries survive backup, score once and support removal without phantom points', () => {
  const s = initial()
  s.journal[day] = { note: '', mood: 0, rating: 10 }
  assert.throws(() => validate(s))
  const saved = encodeArchive({ format: 'summit-4', data: promote(s), photos: {} })
  const { data } = readArchive(saved, 'America/Chicago')
  assert.equal(data.journal[day].rating, 10)
  assert.equal(rewards(data, day).today, 5)
  data.journal[day].mood = 3
  delete data.journal[day].rating
  assert.equal(rewards(data, day).today, 5)
  delete data.journal[day]
  assert.equal(rewards(data, day).today, 0)
  for (const rating of [0, 2.8, 11]) {
    data.journal[day] = { note: '', mood: 0, rating }
    assert.throws(() => validate(data))
  }
})
test('count only eligible logs and compare the best previous month at a year boundary', () => {
  const s = initial()
  s.habits.push({
    id: 'h',
    kind: 'count',
    title: 'Train',
    icon: 'move',
    unit: 'min',
    step: 5,
    start: '2026-12-01',
    target: 5,
    weekdays: [5],
    archived: true,
    logs: {
      '2026-11-27': 10,
      '2026-12-18': 5,
      '2026-12-25': 10,
      '2027-01-01': 6,
      '2027-01-08': 4,
      '2027-01-09': 5,
    },
  })
  s.journal['2026-11-15'] = { note: '', mood: 4 }
  const r = rewards(s, '2027-01-10')
  assert.equal(r.monthly.bestLabel, 'Dec 2026')
  assert.equal(r.monthly.best, 20)
  assert.equal(r.monthly.current, 10)
  assert.equal(r.xp, 35)
})
test('the 75 day badge cannot be assembled across attempts', () => {
  let s = initial()
  for (let i = 0; i < 75; i++) s = finish(s, addDays(day, i))
  const end = addDays(day, 74)
  assert.equal(rewards(s, end).badges.at(-1)?.earned, true)
  s = closeRun(s, s.runs[0].id, end, newRun(end, 'hard75', end))
  s = finish(s, end)
  assert.equal(rewards(s, end).badges.at(-1)?.earned, false)
  assert.equal(rewards(s, end).badges.at(-1)?.progress, 74)
})
