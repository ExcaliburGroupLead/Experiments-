import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addDays } from '../lib/dates.ts'
import { template, freezePlan, clonePlan, type Plan } from '../lib/core/plan.ts'
import { score, due, type Evidence } from '../lib/core/score.ts'

const start = '2027-01-01'
const day = (n: number) => addDays(start, n - 1)
const begin = (p: Plan) => freezePlan(p, start, 'a', 'America/Chicago', 0)
const walk = begin(template('walk28'))
const focus = begin(template('focus14'))
const hard = begin(template('hard75'))
const soft = begin(template('soft75'))
const walkDay = (n: number, amount = 30) => ({ day: day(n), taskId: 'walk', amount })

test('weekly days accrue once per date and the block counts only on Day 7', () => {
  const e = [walkDay(1), walkDay(1), walkDay(2), walkDay(7, 29), walkDay(8)]
  const open = score(walk, e, day(6))
  assert.equal(open.blocks[0].days, 2)
  assert.equal(open.blocks[0].closed, false)
  assert.equal(open.required, 0)
  assert.equal(open.earned, 0)
  const result = score(walk, e, day(7))
  assert.equal(result.required, 1)
  assert.equal(result.earned, 0)
  assert.equal(result.blocks.length, 1)
  assert.equal(result.blocks[0].closed, true)
  const next = score(walk, [...e, walkDay(7, 1)], day(8))
  assert.equal(next.required, 1)
  assert.equal(next.earned, 1)
  assert.deepEqual(
    next.blocks.map((b) => [b.start, b.end, b.days]),
    [
      [day(1), day(7), 3],
      [day(8), day(14), 1],
    ],
  )
  assert.equal(next.won, false)
  assert.equal(score(walk, e, day(35)).required, 4)
})

test('daily, optional, off, practice and out-of-range dates remain separate', () => {
  const p = clonePlan(focus.plan, 'personal')
  p.tasks.push({ ...p.tasks[0], id: 'extra', required: false, schedule: { kind: 'daily' } })
  const a = begin(p)
  assert.deepEqual(due(a, day(0)), [])
  assert.deepEqual(due(a, day(1)), ['focus', 'extra'])
  assert.deepEqual(due(focus, day(2)), [])
  assert.deepEqual(due(a, day(2)), ['extra'])
  assert.deepEqual(due(a, day(15)), [])
  const logs = Array.from({ length: 16 }, (_, i) => ({ day: day(i), taskId: 'focus', amount: 40 }))
  assert.equal(score(a, logs, day(0)).required, 0)
  assert.equal(score(a, logs, day(3)).earned, 1)
  const done = score(a, logs, day(15))
  assert.equal(done.required, 10)
  assert.equal(done.earned, 10)
  assert.equal(done.won, true)
  assert.equal(score(a, [], day(15)).review, false)
  assert.equal(score(a, [], day(15)).won, false)
})

test('strict plans distinguish unresolved omissions from confirmed misses and a full finish', () => {
  assert.equal(score(hard, [], day(0)).review, false)
  assert.equal(score(hard, [], day(2)).review, true)
  const miss = { day: day(1), taskId: 'diet', amount: 0, missed: true }
  assert.equal(score(hard, [miss], day(2)).restartDue, true)
  assert.equal(score(hard, [], day(75)).won, false)
  const logs = Array.from({ length: 75 }, (_, i) =>
    hard.plan.tasks.map((t) => ({ day: day(i + 1), taskId: t.id, amount: t.target })),
  ).flat()
  assert.equal(score(hard, logs, day(74)).won, false)
  const finish = score(hard, logs, day(75))
  assert.equal(finish.required, 450)
  assert.equal(finish.earned, 450)
  assert.equal(finish.won, true)
  assert.equal(finish.review, false)
  assert.equal(score(hard, logs.slice(1), day(76)).won, false)
})

test('one 75 Soft rest per calendar week, separate from practice and other tasks', () => {
  const rest = (n: number, taskId = 'workout'): Evidence => ({ day: day(n), taskId, rest: true, amount: 0 })
  const result = score(soft, [rest(4), rest(0), rest(3), rest(1), rest(2, 'diet')], day(4))
  assert.equal(result.required, 16)
  assert.equal(result.earned, 2)
  assert.equal(result.restartDue, false)
  assert.equal(score(hard, [rest(1, 'workout1')], day(1)).earned, 0)
  assert.equal(score(begin(clonePlan(soft.plan, 'copy')), [rest(1)], day(1)).earned, 0)
})

test('strict quota stays open until its closing date, then accepts a block miss on that date', () => {
  const plan = clonePlan(walk.plan, 'walk-strict')
  const a = begin({ ...plan, miss: 'restart' })
  const miss = { ...walkDay(7, 0), missed: true }
  assert.equal(score(a, [miss], day(6)).review, false)
  assert.equal(score(a, [miss], day(6)).restartDue, false)
  assert.equal(score(a, [], day(7)).review, true)
  assert.equal(score(a, [miss], day(7)).restartDue, true)
  assert.equal(score(a, [walkDay(1), walkDay(2), walkDay(3)], day(7)).review, false)
})

test('a confirmed quota miss preserves an actual walk on the closing date', () => {
  const a = begin({ ...clonePlan(walk.plan, 'strict'), miss: 'restart' })
  const miss = { ...walkDay(7, 0), missed: true }
  const missed = score(a, [walkDay(1), walkDay(7), miss], day(7))
  assert.equal(missed.restartDue, true)
  assert.equal(missed.blocks[0].days, 2)
  assert.deepEqual(missed.firstMiss, { taskId: 'walk', day: day(7) })
  const corrected = score(a, [walkDay(1), walkDay(2), walkDay(7), miss], day(7))
  assert.equal(corrected.restartDue, false)
  assert.equal(corrected.earned, 1)
})

test('two simultaneous quotas keep distinct block counts and optional work cannot fail a run', () => {
  const p = clonePlan(walk.plan, 'two-quotas')
  p.tasks.push({ ...p.tasks[0], id: 'extra', required: false, schedule: { kind: 'quota', days: 7 } })
  const a = begin({ ...p, miss: 'restart', days: 7 })
  const s = score(a, [walkDay(1), walkDay(2), walkDay(3)], day(7))
  assert.deepEqual(
    s.blocks.map((b) => [b.taskId, b.days]),
    [
      ['walk', 3],
      ['extra', 0],
    ],
  )
  assert.equal(s.earned, 1)
  assert.equal(s.required, 1)
  assert.equal(s.review, false)
  assert.equal(s.won, true)
})

test('a decimal amount can accrue over multiple sessions but invalid values are rejected', () => {
  const p = clonePlan(template('read30'), 'fractional')
  p.tasks[0].target = 1
  const a = begin(p)
  const part = { day: start, taskId: 'read', amount: 0.1 }
  assert.equal(score(a, Array(10).fill(part), start).earned, 1)
  assert.equal(part.amount, 0.1)
  for (const amount of [NaN, Infinity, -1]) assert.throws(() => score(a, [{ ...part, amount }], start))
})
