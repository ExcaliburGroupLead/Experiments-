import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, validate, total, week, items, record, closeRun, newRun, type State } from '../lib/model.ts'
import { template, clonePlan, freezePlan } from '../lib/core/plan.ts'
import { startPlan, logEntry, retire, panels, markMiss, evidence } from '../lib/core/tracker.ts'
import { goalPace, pace } from '../lib/core/activity.ts'
import { score } from '../lib/core/score.ts'

const d = '2027-01-01',
  later = '2027-01-10'
function prepare() {
  let s = initial()
  for (const unit of ['sessions', 'minutes', 'pages'])
    s.habits.push({
      id: unit,
      title: unit,
      unit,
      start: d,
      weekdays: week,
      kind: 'total',
      target: 100,
      archived: false,
      logs: {},
      step: 1,
      icon: 'star',
    })
  for (const id of ['first', 'second'])
    s = startPlan(s, freezePlan(template('walk28'), d, id, 'America/Chicago', 0))
  return s
}
const amount = (s: State, i = 0) => total(s.habits[i], s, d)
const outdoor = (s: State) => 'outdoor:' + s.runs[0].id
const walk = (s: State, n: number, others: string[] = []) => logEntry(s, 'first', 'walk', d, n, others, later)

test('one walk fills one Hard slot, a weekly day and a session. Re-saving is idempotent', () => {
  let s = prepare()
  const links = [outdoor(s), 'goal:sessions', 'goal:minutes', 'task:second:walk']
  s = walk(s, 47, links)
  const id = s.challenges!.activities[0].id
  s = walk(s, 47, links)
  assert.equal(s.challenges!.activities.length, 1)
  assert.equal(s.challenges!.activities[0].id, id)
  assert.equal(amount(s), 1)
  assert.equal(amount(s, 1), 47)
  assert.equal(s.runs[0].days[d].workout2.done, true)
  assert.equal(s.runs[0].days[d].workout1, undefined)
  assert.equal(panels(s, d, d)[0].rows[0].source, 'Walk 28')
  assert.equal(score(s.challenges!.attempts[0], evidence(s.challenges!, 'second'), d).blocks[0].days, 1)
  const detached = logEntry(s, 'second', 'walk', d, 0, [], later)
  assert.equal(amount(detached), 1)
  assert.equal(detached.runs[0].days[d].workout2.done, true)
  assert.equal(panels(detached, d, d)[0].rows[0].amount, 0)
  const revised = walk(detached, 40, ['goal:minutes'])
  assert.equal(amount(revised), 0)
  assert.equal(amount(revised, 1), 40)
  assert.equal(revised.runs[0].days[d].workout2.done, false)
  assert.equal(amount(s, 1), 47)
})

test('manual workout edit is independent, no second Hard slot or duplicate source', () => {
  const s = prepare()
  for (const bad of [
    [outdoor(s), outdoor(s)],
    ['goal:pages'],
    ['task:first:walk'],
    ['goal:minutes', 'goal:minutes'],
    ['goal:unknown'],
  ])
    assert.throws(() => walk(s, 47, bad))
  assert.throws(() => walk(s, 44.999, [outdoor(s)]))
  assert.throws(() => logEntry(s, 'first', 'walk', later, 47, [], d))
  const saved = walk(s, 47, [outdoor(s), 'goal:sessions'])
  const x = items(saved, d).find((x) => x.task === 'workout2')!
  const cleared = record(saved, d, x, 0)
  assert.equal(cleared.challenges!.activities[0].outdoor, undefined)
  assert.equal(amount(cleared), 1)
  const manual = record(cleared, d, x, 1)
  assert.throws(() => walk(manual, 47, [outdoor(manual)]))
  assert.equal(walk(manual, 0).runs[0].days[d].workout2.done, true)
  const bad = structuredClone(saved)
  bad.challenges!.activities[0].tasks.push({ attemptId: 'first', taskId: 'walk' })
  assert.throws(() => validate(bad))
})

test('archiving freezes work and cannot duplicate annual amounts', () => {
  let s = prepare()
  s = walk(s, 60, ['goal:minutes', 'task:second:walk', outdoor(s)])
  s = retire(s, 'second', later)
  assert.throws(() => logEntry(s, 'second', 'walk', d, 23, [], later))
  s = walk(s, 49, ['goal:minutes', outdoor(s)])
  assert.equal(amount(s, 1), 49)
  assert.equal(panels(s, d, later)[0].rows[0].amount, 60)
  const next = closeRun(s, s.runs[0].id, later, newRun(later, 'hard75', later))
  const changed = walk(next, 20, ['goal:minutes'])
  assert.equal(changed.runs[1].days[d].workout2.done, true)
  assert.equal(amount(changed, 1), 20)
})

test('partial amounts, corrections, weekly closing, future lock and manual goal totals', () => {
  const p = clonePlan(template('read30'), 'my-plan')
  p.miss = 'restart'
  p.days = 1
  let s = startPlan(prepare(), freezePlan(p, d, 'reading', 'UTC', 0))
  s.habits[2].logs[d] = 2
  s = logEntry(s, 'reading', 'read', d, 6, ['goal:pages'], d)
  assert.equal(amount(s, 2), 8)
  assert.throws(() => markMiss(s, 'reading', 'read', d, d))
  assert.equal(panels(s, d, later)[0].reviewDay, d)
  s = markMiss(s, 'reading', 'read', d, later)
  assert.equal(panels(s, d, later)[0].rows[0].amount, 6)
  assert.equal(panels(s, d, later)[0].rows[0].missed, true)
  s = markMiss(s, 'reading', 'read', d, later)
  s = logEntry(s, 'reading', 'read', d, 20, ['goal:pages'], later)
  assert.equal(amount(s, 2), 22)
  assert.equal(panels(s, d, later)[0].status, 'Completed')
  assert.equal(pace(10, 0, true), null)
  assert.equal(goalPace(10, 21, 'sessions'), 4)
  assert.equal(goalPace(10, 21, 'miles'), 3.34)
})
