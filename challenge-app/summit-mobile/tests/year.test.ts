import { test } from 'node:test'
import assert from 'node:assert/strict'
import { closeRun, initial, newRun, week, type Habit } from '../lib/model.ts'
import { addDays, mondayOf } from '../lib/dates.ts'
import { emptyPlanner, setBreak } from '../lib/core/planner.ts'
import { clonePlan, freezePlan, template } from '../lib/core/plan.ts'
import { logEntry, markMiss, startPlan, retire } from '../lib/core/tracker.ts'
import { yearGrid, yearTracks } from '../lib/core/year.ts'

const routine = (): Habit => ({
  id: 'walk',
  title: 'Walk',
  kind: 'count',
  target: 30,
  step: 5,
  unit: 'min',
  start: '2025-01-01',
  weekdays: week,
  icon: 'move',
  archived: false,
  logs: {},
})

test('exactly 365 civil dates align under Mondays including leap day, DST and partial weeks', () => {
  for (const now of ['2027-01-03', '2027-01-04', '2028-03-01', '2026-12-31']) {
    const s = initial()
    const h = routine()
    s.habits = [h]
    h.logs[addDays(now, -365)] = 30
    h.logs[addDays(now, -364)] = 30
    h.logs[now] = 30
    const grid = yearGrid(yearTracks(s, now)[0], now)
    assert.equal(grid.weeks.length, 53)
    assert.equal(grid.done, 2)
    assert.equal(grid.start, addDays(now, -364))
    const days = grid.weeks.flatMap((w) => {
      assert.equal(w.monday, mondayOf(w.monday))
      return w.days.flatMap((status, j) => (status ? [addDays(w.monday, j)] : []))
    })
    assert.equal(days.length, 365)
    assert.equal(days[0], grid.start)
    assert.equal(days[364], now)
    if (now === '2028-03-01') assert.equal(days[363], '2028-02-29')
  }
})

test('recurring habits distinguish days off, missed, rest, partial, pending and future dates', () => {
  const s = initial()
  const h = routine()
  h.weekdays = [1, 2, 3, 4, 5]
  h.logs = { '2027-01-04': 45, '2027-01-05': 21 }
  s.habits = [h, { ...h, id: 'aggregate', kind: 'total' }]
  s.planner = setBreak(emptyPlanner(), h.id, '2027-01-06', true, '2027-01-01')
  const tracks = yearTracks(s, '2027-01-11')
  assert.equal(
    tracks.some((t) => t.id === 'habit:aggregate'),
    false,
  )
  const track = tracks[0]
  assert.deepEqual(
    Array.from({ length: 9 }, (_, i) => track.at(addDays('2027-01-04', i)).mark),
    ['done', 'partial', 'rest', 'missed', 'missed', 'off', 'off', 'open', 'future'],
  )
  assert.match(track.at('2027-01-05').detail, /21 \/ 30 min/)
  h.archived = true
  const archived = yearTracks(s, '2027-01-11').find((t) => t.id === 'habit:walk')!
  assert.equal(archived.at('2027-01-07').mark, 'unknown')
  assert.equal(archived.at('2027-01-04').mark, 'done')
})

test('trend compares two full 28-day windows through yesterday', () => {
  const now = '2027-08-31'
  const s = initial()
  const h = routine()
  for (const offset of [-57, -56, -28, -1, 0]) h.logs[addDays(now, offset)] = 30
  s.habits = [h]
  const grid = yearGrid(yearTracks(s, now)[0], now)
  assert.equal(grid.done, 5)
  assert.match(grid.trend, /2 days met.*1 more/)
})

test('practice is distinct from official completions, pending reviews and historical misses after restart', () => {
  const s = initial()
  s.runs[0].days = {
    '2026-12-28': { water: { count: 128 } },
    '2026-12-29': { water: { count: 64 } },
    '2027-01-01': { water: { count: 128 } },
    '2027-01-03': { water: { count: 128 } },
  }
  const now = '2027-01-04'
  const prior = yearTracks(s, now).find((t) => t.id === 'hard75:water')!
  assert.equal(prior.at('2027-01-02').mark, 'review')
  const next = closeRun(s, s.runs[0].id, '2027-01-03', newRun('2027-01-03', 'hard75', '2027-01-03'))
  const water = yearTracks(next, now).find((t) => t.id === 'hard75:water')!
  assert.equal(water.at('2026-12-29').mark, 'partial')
  assert.match(water.at('2026-12-29').detail, /Practice/)
  assert.equal(water.at('2027-01-02').mark, 'missed')
  assert.equal(water.at('2027-01-03').mark, 'review')
  const grid = yearGrid(water, now)
  assert.equal(grid.done, 1)
  assert.equal(grid.practice, 1)
  delete next.runs[1].end
  assert.equal(
    yearTracks(next, now)
      .find((t) => t.id === 'hard75:water')!
      .at('2027-01-02').mark,
    'unknown',
  )
  next.runs.push(newRun('2027-01-01', 'soft75', '2027-01-01'))
  next.runs.at(-1)!.days['2027-01-02'] = { workout: { rest: true } }
  assert.equal(
    yearTracks(next, now)
      .find((t) => t.id === 'soft75:workout')!
      .at('2027-01-02').mark,
    'rest',
  )
})

test('weekly plans show actual activity without inventing daily misses and respect retirement', () => {
  const now = '2027-01-10'
  let s = startPlan(initial(), freezePlan(template('walk28'), '2027-01-01', 'walk1', 'America/Chicago', 0))
  s = logEntry(s, 'walk1', 'walk', '2027-01-02', 47, [], now)
  s = logEntry(s, 'walk1', 'walk', '2027-01-03', 20, [], now)
  s = retire(s, 'walk1', now)
  const track = yearTracks(s, now).find((t) => t.id === 'plan:walk1:walk')!
  assert.equal(track.at('2027-01-01').mark, 'flex')
  assert.equal(track.at('2027-01-02').mark, 'done')
  assert.equal(track.at('2027-01-03').mark, 'partial')
  assert.equal(track.at('2027-01-11').mark, 'off')
  assert.equal(yearGrid(track, now).done, 1)
  const focus = startPlan(
    initial(),
    freezePlan(template('focus14'), '2027-01-01', 'f1', 'America/Chicago', 0),
  )
  const f = yearTracks(focus, now).find((t) => t.id === 'plan:f1:focus')!
  assert.equal(f.at('2027-01-02').mark, 'off')
  assert.equal(f.at('2027-01-04').mark, 'missed')
})

test('a confirmed weekly shortfall preserves the qualifying walk on its closing day and optional rows', () => {
  const plan = clonePlan(template('walk28'), 'my-plan')
  plan.miss = 'restart'
  plan.tasks.push({ ...template('read30').tasks[0], required: false })
  const now = '2027-01-10'
  let s = startPlan(initial(), freezePlan(plan, '2027-01-01', 'walking', 'America/Chicago', 0))
  s = logEntry(s, 'walking', 'walk', '2027-01-07', 30, [], now)
  s = markMiss(s, 'walking', 'walk', '2027-01-07', now)
  const tracks = yearTracks(s, now)
  assert.equal(tracks.find((t) => t.id === 'plan:walking:walk')!.at('2027-01-07').mark, 'done')
  assert.equal(tracks.find((t) => t.id === 'plan:walking:read')!.at('2027-01-07').mark, 'flex')
})
