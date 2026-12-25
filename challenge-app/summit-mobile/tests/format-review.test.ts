import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { addDays } from '../lib/dates.ts'
import { clonePlan, freezePlan, parseAttempt, parsePlan, presetIds, template } from '../lib/core/plan.ts'
import { score, type Evidence } from '../lib/core/score.ts'
import { startPlan, logEntry, evidence, panels } from '../lib/core/tracker.ts'
import { readArchive, encodeArchive } from '../lib/core/archive.ts'
import { validate, total, runStats } from '../lib/model.ts'

// Fixed baseline bytes, not regenerated from templates during tests. Synthetic only.
const fixture = JSON.parse(readFileSync(new URL('../../../docs/summit/fixtures/preset-baseline-466376c.json', import.meta.url), 'utf8'))
const start = '2027-01-01'
const zone = 'America/Chicago'
function candidate() {
  const p = clonePlan(template('walk28'), 'qa-only-walk-5x20')
  p.tasks[0].target = 20
  p.tasks[0].schedule = { kind: 'quota', days: 5 }
  return freezePlan(p, start, 'qa-only-attempt', zone, 0)
}
function walking(counts: number[]): Evidence[] {
  return counts.flatMap((n, block) => Array.from({ length: n }, (_, i) => ({
    day: addDays(start, block * 7 + i), taskId: 'walk', amount: 20,
  })))
}

test('hypothetical 5x20 weekly quota wins 5/5/5/5, not 4/6/5/5; built-in stays 3x30', () => {
  const a = candidate()
  const full = score(a, walking([5, 5, 5, 5]), '2027-01-28')
  assert.deepEqual(full.blocks.map(b => [b.start, b.end, b.days, b.target, b.closed]), [
    ['2027-01-01', '2027-01-07', 5, 5, true],
    ['2027-01-08', '2027-01-14', 5, 5, true],
    ['2027-01-15', '2027-01-21', 5, 5, true],
    ['2027-01-22', '2027-01-28', 5, 5, true],
  ])
  assert.deepEqual([full.earned, full.required, full.finished, full.won], [4, 4, true, true])
  const uneven = score(a, walking([4, 6, 5, 5]), a.lastDay)
  assert.deepEqual([uneven.earned, uneven.required, uneven.finished, uneven.won], [3, 4, true, false])
  // Extra minutes or duplicate entries on one date cannot earn another distinct day.
  const duplicate = score(a, [...walking([4, 6, 5, 5]), { day: start, taskId: 'walk', amount: 200 }], a.lastDay)
  assert.equal(duplicate.blocks[0].days, 4)
  assert.equal(duplicate.won, false)
  const builtin = template('walk28')
  assert.deepEqual([builtin.days, builtin.miss, builtin.tasks[0].target, builtin.tasks[0].schedule], [28, 'continue', 30, { kind: 'quota', days: 3 }])
  assert.equal(score(freezePlan(builtin, start, 'original', zone, 0), walking([5,5,5,5]), a.lastDay).earned, 0)
})

test('continue-on-miss daily reading is still all 30 daily requirements, not N-of-M or total pages', () => {
  const a = freezePlan(template('read30'), start, 'reading', zone, 0)
  const logs = (n: number, amount = 10) => Array.from({ length: n }, (_, i) => ({ day: addDays(start, i), taskId: 'read', amount }))
  for (const [n, won] of [[25, false], [30, true]] as const) {
    const result = score(a, logs(n), a.lastDay)
    assert.deepEqual([result.earned, result.required, result.finished, result.won, result.review, result.restartDue], [n, 30, true, won, false, false])
  }
  assert.equal(score(a, logs(25, 12), a.lastDay).earned, 25) // 300 pages is not 30 qualifying days.
  assert.equal(score(a, logs(30), '2027-01-29').finished, false)
  assert.throws(() => parsePlan({ ...clonePlan(a.plan, 'qa-n-of-m'), success: { kind: 'days', minimum: 25 } }))
  assert.throws(() => parsePlan({ ...clonePlan(a.plan, 'qa-quota'), tasks: [{ ...a.plan.tasks[0], schedule: { kind: 'quota', days: 25 } }] }))
})

test('fixed known-preset snapshots parse exactly; altered ID payloads and edition bumps do not opt into new rules', () => {
  assert.deepEqual([...new Set(fixture.attempts.map((a: any) => a.plan.id))], [...presetIds])
  for (const saved of fixture.attempts) {
    assert.deepEqual(parseAttempt(JSON.parse(JSON.stringify(saved))), saved)
    assert.deepEqual(parsePlan(saved.plan), template(saved.plan.id))
    for (const patch of [{ edition: 2 }, { title: saved.plan.title + ' changed' }, { days: saved.plan.days + 7 }]) {
      assert.throws(() => parsePlan({ ...saved.plan, ...patch }), /custom copy/)
    }
    const changed = structuredClone(saved)
    changed.plan.tasks[0].title += ' changed'
    assert.throws(() => parseAttempt(changed), /custom copy/)
  }
  const custom = candidate()
  assert.deepEqual(parseAttempt(custom), custom)
  const wrongId = structuredClone(custom)
  wrongId.plan.id = 'walk28'
  assert.throws(() => parseAttempt(wrongId), /custom copy/)
  // Exact schema requires the same values, not the same JSON key insertion order.
  assert.deepEqual(parsePlan(Object.fromEntries(Object.entries(template('walk28')).reverse())), template('walk28'))
})

test('fixed active/finished attempts reload/export/restore; candidate start and unlinked log preserve history and credits', () => {
  const savedBytes = JSON.stringify(fixture.archive)
  const old = readArchive(savedBytes, zone)
  assert.deepEqual(old, fixture.archive)
  assert.deepEqual(validate(JSON.parse(JSON.stringify(old.data))), old.data)
  assert.deepEqual(readArchive(encodeArchive(old), zone), old)
  const tampered = structuredClone(fixture.archive)
  tampered.data.challenges.attempts.find((a: any) => a.plan.id === 'walk28').plan.tasks[0].target = 20
  assert.throws(() => readArchive(JSON.stringify(tampered), zone), /custom copy/)
  const state = old.data
  const totals = state.habits.map(h => total(h, state))
  assert.ok(totals[0] > 5) // Explicit historical walking links are present, not an empty control.
  const oldScores = state.challenges.attempts.map(a => score(a, evidence(state.challenges, a.id), fixture.asOf))
  for (const p of panels(state, fixture.asOf, fixture.asOf)) {
    assert.equal(p.status, p.attempt.id.endsWith('finished') ? 'Completed' : 'Day 10 of ' + state.challenges.attempts.find(a => a.id === p.attempt.id)!.plan.days)
  }
  let next = startPlan(state, candidate())
  next = logEntry(next, 'qa-only-attempt', 'walk', start, 20, [], fixture.asOf)
  assert.deepEqual(next.challenges!.attempts.slice(1), state.challenges.attempts)
  assert.deepEqual(next.runs, state.runs)
  assert.deepEqual(next.habits, state.habits)
  assert.deepEqual(next.challenges!.misses, state.challenges.misses)
  for (const activity of state.challenges.activities) assert.deepEqual(next.challenges!.activities.find(a => a.id === activity.id), activity)
  assert.deepEqual(next.habits.map(h => total(h, next)), totals)
  assert.deepEqual(state.challenges.attempts.map(a => score(a, evidence(next.challenges!, a.id), fixture.asOf)), oldScores)
  const restored = readArchive(encodeArchive({ ...old, data: next as typeof state }), zone)
  assert.deepEqual(restored.data, next)
  assert.deepEqual(restored.photos, old.photos)
  assert.equal(JSON.stringify(old), savedBytes)
})

test('75-day strict control is unchanged; named 75 presets use original runs, not the custom ledger', () => {
  const hard = parseAttempt(fixture.attempts.find((a: any) => a.plan.id === 'hard75' && a.id.endsWith('active')))
  const logs = Array.from({ length: 75 }, (_, i) => hard.plan.tasks.map(t => ({ day: addDays(start, i), taskId: t.id, amount: t.target }))).flat()
  assert.equal(hard.lastDay, '2027-03-16')
  const full = score(hard, logs, hard.lastDay)
  assert.deepEqual([full.required, full.earned, full.won], [450, 450, true])
  assert.equal(score(hard, logs, '2027-03-15').won, false)
  const miss = score(hard, [...logs.slice(1), { ...logs[0], amount: 0, missed: true }], hard.lastDay)
  assert.deepEqual([miss.won, miss.restartDue], [false, true])
  const old = readArchive(JSON.stringify(fixture.archive), zone)
  assert.throws(() => startPlan(old.data, hard), /original program/)
  const finishedHard = old.data.runs.find(r => r.id === 'original-hard75-finished')!
  assert.equal(runStats(finishedHard, fixture.asOf).done, 75)
})
