import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defById } from '../lib/challenges.ts'
import {
  clonePlan,
  freezePlan,
  parseAttempt,
  parsePlan,
  planError,
  presetIds,
  template,
} from '../lib/core/plan.ts'

const start = '2027-01-01'
const draft = (id = 'walk28') => clonePlan(template(id), 'my-plan')
const launch = (p = draft(), from = start) => freezePlan(p, from, 'r', 'America/Chicago', 0)

test('all five templates are independent and preserve 75 task keys, units and order', () => {
  assert.deepEqual(presetIds, ['hard75', 'soft75', 'walk28', 'read30', 'focus14'])
  for (const id of presetIds) {
    const p = template(id)
    assert.deepEqual(parsePlan(p), p)
    p.tasks[0].title = 'Changed'
    assert.notEqual(template(id).tasks[0].title, 'Changed')
  }
  for (const id of ['hard75', 'soft75']) {
    const p = template(id)
    const def = defById(id)!
    assert.equal(p.days, 75)
    assert.deepEqual(
      p.tasks.map((t) => t.id),
      def.tasks.map((t) => t.id),
    )
    assert.equal(p.tasks.length, id === 'hard75' ? 6 : 4)
    assert.equal(p.miss, id === 'hard75' ? 'restart' : 'continue')
    const water = p.tasks.find((t) => t.id === 'water')!
    assert.equal(water.target, id === 'hard75' ? 128 : 3)
    assert.equal(water.unit, id === 'hard75' ? 'oz' : 'L')
    assert.equal(launch(p).lastDay, '2027-03-16')
  }
  assert.throws(() => template('unknown'))
  assert.throws(() => template('constructor'))
})

test('a copy is custom and the official challenge cannot be silently altered', () => {
  const hard = template('hard75')
  assert.throws(() => parsePlan({ ...hard, days: 74 }))
  assert.throws(() => parsePlan({ ...hard, miss: 'continue' }))
  assert.throws(() => parsePlan({ ...hard, id: 'custom-hard' })) // photo requires original Hard
  assert.throws(() => clonePlan(hard, 'soft75'))
  const copy = clonePlan(hard, 'custom-hard')
  assert.equal(copy.tasks.find((t) => t.id === 'photo')?.kind, 'check')
  assert.equal(hard.tasks.find((t) => t.id === 'photo')?.kind, 'photo')
  assert.doesNotThrow(() => parsePlan({ ...copy, days: 14, miss: 'continue' }))
})

test('freeze a complete edition without sharing nested arrays with editor or decoded JSON', () => {
  const p = draft('focus14')
  const a = launch(p)
  p.tasks[0].target = 1
  p.edition++
  const pattern = p.tasks[0].schedule
  assert.equal(pattern.kind, 'weekdays')
  pattern.days.pop()
  assert.equal(a.plan.edition, 1)
  assert.equal(a.plan.tasks[0].target, 25)
  assert.deepEqual(a.plan.tasks[0].schedule, { kind: 'weekdays', days: [1, 2, 3, 4, 5] })
  const restored = parseAttempt(JSON.parse(JSON.stringify(a)))
  assert.deepEqual(restored, a)
  assert.ok(Object.isFrozen(restored.plan.tasks[0]))
  assert.ok(Object.isFrozen(restored.plan.tasks))
  const frozen = restored.plan.tasks[0].schedule
  assert.equal(frozen.kind, 'weekdays')
  assert.ok(Object.isFrozen(frozen.days))
  assert.throws(() => parseAttempt({ ...a, lastDay: '2027-02-01' }))
  assert.throws(() => parseAttempt({ ...a, extra: true }))
})

test('inclusive calendar dates, supported zones, rollover and required opportunities', () => {
  assert.equal(launch().lastDay, '2027-01-28')
  const p = draft('focus14')
  assert.equal(launch({ ...p, days: 1 }).lastDay, start)
  assert.throws(() => launch({ ...p, days: 2 }, '2027-01-02'), /scheduled/)
  assert.throws(() => launch({ ...p, days: 1 }, '2027-02-29'))
  assert.equal(launch({ ...p, days: 2 }, '2028-02-28').lastDay, '2028-02-29')
  assert.throws(() => launch(p, '2199-12-31'))
  assert.throws(() => freezePlan(p, start, 'r', 'America/Nowhere', 0))
  for (const cutoff of [-1, 0.5, 7]) assert.throws(() => freezePlan(p, start, 'r', 'UTC', cutoff))
  assert.equal(freezePlan(p, start, 'r', 'UTC', 6).cutoff, 6)
})

test('strict drafts reject invalid fields, limits, task rules and schedules', () => {
  const p = draft()
  const t = p.tasks[0]
  for (const days of [0, 29, 366, 14.1]) assert.throws(() => parsePlan({ ...p, days }))
  for (const patch of [
    { id: '__proto__' },
    { edition: 0 },
    { edition: 1.2 },
    { unknown: true },
    { title: ' ' },
    { tasks: [] },
    { tasks: [t, t] },
    { tasks: Array.from({ length: 13 }, (_, i) => ({ ...t, id: String(i) })) },
  ])
    assert.throws(() => parsePlan({ ...p, ...patch }))
  for (const change of [
    { unknown: true },
    { required: false },
    { id: 'constructor' },
    { metric: '' },
    { unit: 'sec' },
    { kind: 'count', unit: ' ' },
    { kind: 'check', target: 2 },
    { target: NaN },
    { target: Infinity },
    { target: 0 },
    { target: -1 },
    { kind: 'unknown' },
    { schedule: { kind: 'daily', days: 2 } },
    { schedule: { kind: 'weekly' } },
    ...[0, -1, 2.5, 8].map((days) => ({ schedule: { kind: 'quota', days } })),
    ...[[], [1, 1], [7], [-1], [0.5]].map((days) => ({ schedule: { kind: 'weekdays', days } })),
  ])
    assert.throws(() => parsePlan({ ...p, tasks: [{ ...t, ...change }] }))
  assert.throws(
    () => parsePlan({ ...p, days: 29 }),
    (err) => /28|35/.test(planError(err)),
  )
  assert.doesNotThrow(() => parsePlan({ ...p, days: 365, tasks: [{ ...t, schedule: { kind: 'daily' } }] }))
})
