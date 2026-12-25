import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { addDays } from '../lib/dates.ts'
import { clonePlan, freezePlan, parseAttempt, template, type Plan, type Task } from '../lib/core/plan.ts'
import { score } from '../lib/core/score.ts'
import { readArchive, encodeArchive } from '../lib/core/archive.ts'
import { parseRules, evaluateRules, type RuleEvent, type RuleSnapshot } from '../lib/core/windowRules.ts'

const start = '2027-01-01'
const at = (date: string) => new Date(date + 'T12:00:00Z')
const after = at('2027-04-01')
const day = (n: number) => addDays(start, n - 1)
const read = clonePlan(template('read30'), 'synthetic-reading')
const perTask: RuleSnapshot['success'] = { kind: 'perTask', overrides: [] }
function rules(plan: Plan = read, success: RuleSnapshot['success'] = perTask, zone = 'UTC', cutoff = 0) {
  return parseRules({
    format: 'summit-custom-rules-1',
    attempt: freezePlan(plan, start, 'trial', zone, cutoff),
    success,
  })
}
function event(n: number, amount = 10, taskId = 'read', id = taskId + '-' + n): RuleEvent {
  return { id, revision: 1, attemptId: 'trial', taskId, day: day(n), amount }
}
const entries = (n: number, amount = 10) => Array.from({ length: n }, (_, i) => event(i + 1, amount))
const flexible: RuleSnapshot['success'] = {
  kind: 'perTask',
  overrides: [{ taskId: 'read', kind: 'qualifyingDays', minimum: 25 }],
}
const total: RuleSnapshot['success'] = { kind: 'perTask', overrides: [{ taskId: 'read', kind: 'total' }] }
const check: Task = {
  ...read.tasks[0],
  id: 'check',
  kind: 'check',
  target: 1,
  unit: '',
  title: 'Reflect',
  metric: 'reflect',
}
const two = { ...read, days: 3, tasks: [read.tasks[0], check] }

test('daily, 25 qualifying dates and a cumulative amount have distinct results', () => {
  const daily = rules(),
    days = rules(read, flexible)
  const pages = rules({ ...read, tasks: [{ ...read.tasks[0], target: 300 }] }, total)
  for (const [logs, expected] of [
    [entries(24), [false, false, false]],
    [entries(25), [false, true, false]],
    [entries(25, 12), [false, true, true]],
    [[event(1, 300)], [false, false, true]],
    [entries(30), [true, true, true]],
  ] as const)
    assert.deepEqual(
      [daily, days, pages].map((r) => evaluateRules(r, logs, after).won),
      expected,
    )
  assert.equal(evaluateRules(days, [...entries(24), event(25, 9.99)], after).won, false)
  assert.equal(
    evaluateRules(days, [...entries(24), event(25, 4), event(25, 6, 'read', 'extra')], after).won,
    true,
  )
  assert.equal(evaluateRules(pages, [event(1, 299.99)], after).won, false)
})

test('whole-day success requires overlap, per-task success permits different dates', () => {
  const together = rules(two, { kind: 'completeDays', minimum: 2 })
  const separate = rules(two, {
    kind: 'perTask',
    overrides: two.tasks.map((t) => ({ taskId: t.id, kind: 'qualifyingDays', minimum: 2 })),
  })
  const logs = [...entries(2), event(2, 1, 'check'), event(3, 1, 'check')]
  assert.equal(evaluateRules(separate, logs, after).won, true)
  assert.equal(evaluateRules(together, logs, after).requirements[0].earned, 1)
  assert.equal(evaluateRules(together, [...logs, event(2, 1, 'check', 'retry')], after).won, false)
  assert.equal(evaluateRules(together, [...logs, event(3)], after).won, true)
  assert.throws(() => evaluateRules(together, [event(2, 2, 'check')], after), /once/)
})

test('weekly quotas use distinct dates in each start-anchored block, including the final boundary', () => {
  const walk = clonePlan(template('walk28'), 'walk-review')
  walk.tasks[0].target = 20
  walk.tasks[0].schedule = { kind: 'quota', days: 5 }
  const strict = rules({ ...walk, miss: 'restart' })
  for (const counts of [
    [5, 5, 5, 5],
    [4, 6, 5, 5],
  ]) {
    const logs = counts.flatMap((n, block) =>
      Array.from({ length: n }, (_, i) => event(1 + 7 * block + i, 20, 'walk')),
    )
    logs.push(event(1, 99, 'walk', 'extra'))
    const result = evaluateRules(strict, logs, after)
    assert.equal(result.requirements[0].earned, counts[0] === 5 ? 4 : 3)
    assert.equal(result.won, counts[0] === 5)
    assert.deepEqual(
      result.blocks.map((b) => [b.start, b.end, b.days]),
      counts.map((n, i) => [day(i * 7 + 1), day(i * 7 + 7), n]),
    )
    assert.equal(evaluateRules(strict, logs, at(day(7))).blocks[0].closed, false)
    assert.equal(evaluateRules(strict, logs, at(day(8))).blocks[0].closed, true)
    assert.equal(evaluateRules(strict, logs, at(day(7))).review, false)
    assert.equal(evaluateRules(strict, logs, at(day(8))).review, counts[0] === 4)
    assert.equal(result.won, score(strict.attempt, logs, day(28)).won)
  }
  assert.throws(() => rules(walk, { kind: 'completeDays', minimum: 1 }), /quota/)
  assert.throws(
    () => rules(walk, { kind: 'perTask', overrides: [{ kind: 'total', taskId: 'walk' }] }),
    /quota/,
  )
  assert.throws(() => rules({ ...walk, days: 27 }), /whole weeks/)
})

test('rest days are excluded, optional tasks cannot help or block required success', () => {
  const task: Task = { ...read.tasks[0], schedule: { kind: 'weekdays', days: [1, 2, 3, 4, 5] } }
  const plan: Plan = { ...read, days: 7, miss: 'restart', tasks: [task, { ...check, required: false }] }
  const logs = [1, 4, 5, 6, 7].map((n) => event(n))
  for (const success of [perTask, { kind: 'completeDays', minimum: 5 } as const]) {
    const r = rules(plan, success)
    const pass = evaluateRules(r, logs, after)
    assert.deepEqual([pass.won, pass.review, pass.requirements[0].earned], [true, false, 5])
    const short = evaluateRules(r, [...logs.slice(1), event(2, 100), event(3), event(1, 1, 'check')], after)
    assert.deepEqual([short.won, short.review, short.requirements[0].earned], [false, true, 4])
  }
  assert.throws(() => rules(plan, { kind: 'completeDays', minimum: 6 }), /Too few/)
  assert.throws(
    () => rules({ ...plan, days: 1, tasks: [{ ...task, schedule: { kind: 'weekdays', days: [2] } }] }),
    /No required/,
  )
  assert.throws(
    () => rules({ ...plan, days: 1, tasks: [task, { ...check, schedule: { kind: 'weekdays', days: [2] } }] }),
    /no scheduled/,
  )
  assert.throws(() => rules({ ...plan, tasks: [{ ...check, required: false }] }), /required/)
})

test('a late actual-date correction replaces the old slot and clears a strict review, even after close', () => {
  const strict = rules({ ...read, days: 2, miss: 'restart' })
  const original = event(1)
  const moved = { ...original, revision: 2, day: day(2) }
  const another = event(1, 10, 'read', 'another')
  assert.equal(evaluateRules(strict, [original, another], after).review, true)
  const corrected = [moved, original, another, moved]
  const result = evaluateRules(strict, corrected, after)
  assert.deepEqual([result.won, result.review], [true, false])
  assert.deepEqual(result, evaluateRules(strict, [...corrected].reverse(), after))
  assert.equal(evaluateRules(strict, [...corrected, { ...moved, revision: 3, amount: 0 }], after).won, false)
  assert.equal(evaluateRules(strict, [original, original], after).requirements[0].earned, 1)
  assert.throws(
    () => evaluateRules(strict, [moved, original, { ...original, amount: 1 }], after),
    /Conflicting/,
  )
  assert.throws(() => evaluateRules(strict, [{ ...original, attemptId: 'other' }], after), /Wrong attempt/)
  assert.throws(() => evaluateRules(strict, [{ ...original, taskId: 'other' }], after), /Wrong attempt/)
  assert.throws(() => evaluateRules(strict, [{ ...original, day: '2027-02-29' }], after))
  for (const amount of [-1, NaN, Infinity])
    assert.throws(() => evaluateRules(strict, [event(1, amount)], after))
})

test('future and out-of-range records never earn current credit, closure is explicit', () => {
  const normal = rules(read, flexible)
  const early: RuleSnapshot = { ...normal, finish: 'early' }
  const logs = [...entries(25), event(0), event(31)]
  assert.equal(evaluateRules(early, logs, at(day(0))).requirements[0].earned, 0)
  assert.equal(evaluateRules(early, logs, at(day(24))).won, false)
  assert.equal(evaluateRules(early, logs, at(day(25))).won, true)
  assert.equal(evaluateRules(normal, logs, at(day(30))).finished, false)
  assert.equal(evaluateRules(normal, logs, at(day(31))).won, true)
  assert.equal(evaluateRules(normal, logs, after).requirements[0].earned, 25)
  assert.equal(evaluateRules(normal, entries(24), after).finished, true)
  assert.equal(evaluateRules(normal, entries(24), after).review, false)
})

test('frozen zone and cutoff bound eligibility across midnight and spring DST', () => {
  const logs = [event(1)]
  const local = rules({ ...read, days: 1 }, perTask, 'America/New_York', 3)
  const pacific = rules({ ...read, days: 1 }, perTask, 'America/Los_Angeles', 3)
  const instant = new Date('2027-01-01T08:00:00Z')
  assert.equal(evaluateRules(local, logs, instant).requirements[0].earned, 1)
  assert.equal(evaluateRules(pacific, logs, instant).requirements[0].earned, 0)
  assert.equal(evaluateRules(local, logs, new Date('2027-01-02T07:59:59Z')).won, false)
  assert.equal(evaluateRules(local, logs, new Date('2027-01-02T08:00:00Z')).won, true)
  assert.equal(evaluateRules(local, [], new Date('2027-03-14T06:59Z')).today, '2027-03-13')
  assert.equal(evaluateRules(local, [], new Date('2027-03-14T07:00Z')).today, '2027-03-14')
  assert.throws(() => rules(read, perTask, 'Imaginary/Zone'))
})

test('strict, versioned custom snapshots round-trip separately and reject ambiguous rules', () => {
  const proposed = rules(read, flexible)
  const copy = parseRules(JSON.parse(JSON.stringify(proposed)))
  assert.deepEqual(copy, proposed)
  assert.ok(Object.isFrozen(copy.attempt.plan.tasks[0].schedule))
  assert.ok(copy.success.kind === 'perTask' && Object.isFrozen(copy.success.overrides[0]))
  assert.throws(() => parseRules({ ...copy, format: 'summit-custom-rules-2' }))
  assert.throws(() => parseRules({ ...copy, finish: 'auto' }))
  assert.throws(() => parseRules({ ...copy, days: 31 }))
  assert.throws(() => parseAttempt(copy))
  for (const minimum of [0, 1.1, 31])
    assert.throws(() =>
      rules(read, { kind: 'perTask', overrides: [{ kind: 'qualifyingDays', taskId: 'read', minimum }] }),
    )
  const rule = { kind: 'total', taskId: 'read' } as const
  assert.throws(() => rules(read, { kind: 'perTask', overrides: [rule, rule] }))
  assert.throws(() => rules(read, { kind: 'perTask', overrides: [{ ...rule, taskId: 'missing' }] }))
  assert.throws(() => rules(two, { kind: 'perTask', overrides: [{ ...rule, taskId: 'check' }] }))
})

test('existing standard attempts and v4 archive stay on the established path', () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL('../../../docs/summit/fixtures/preset-baseline-466376c.json', import.meta.url),
      'utf8',
    ),
  )
  const before = JSON.stringify(fixture)
  const base = rules()
  for (const attempt of fixture.attempts) {
    assert.throws(() => parseRules({ ...base, attempt }), /separate custom/)
    assert.deepEqual(parseAttempt(attempt), attempt)
  }
  const v4 = readArchive(JSON.stringify(fixture.archive), 'UTC')
  assert.deepEqual(readArchive(encodeArchive(v4), 'UTC'), fixture.archive)
  assert.throws(() => readArchive(JSON.stringify(base), 'UTC'))
  assert.equal(JSON.stringify(fixture), before)
})

test('fractional amounts retain threshold accuracy across many days or same-day increments', () => {
  const plan = rules({ ...read, days: 100 }, total)
  const values = entries(100, 0.1)
  const sameDate = values.map((e) => ({ ...e, day: start }))
  for (const logs of [values, sameDate]) {
    assert.equal(evaluateRules(plan, logs, at(day(101))).won, true)
    assert.equal(evaluateRules(plan, logs.slice(1), at(day(101))).won, false)
    assert.equal(evaluateRules(plan, [...logs.slice(1), logs[1]], at(day(101))).won, false)
  }
})
