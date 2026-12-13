import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defById } from '../lib/challenges.ts'
import { addDays, dayNumFor, keyForDayNum, mondayOf, toDateKey } from '../lib/dates.ts'
import {
  challengeStreak,
  completedCount,
  firstFailDay,
  goalStreak,
  isDayComplete,
  isFinished,
  restUsedInWeek,
  tasksSatisfiedCount,
} from '../lib/logic.ts'
import { buildBackup, convertV1, parseBackup } from '../lib/backup.ts'
import { emptyState } from '../lib/types.ts'
import type { ChallengeInstance, DayRecord, Goal } from '../lib/types.ts'

const hard = defById('hard75')!
const soft = defById('soft75')!
const start = '2027-01-01'
const fullyLogged = (): DayRecord => ({
  diet: { done: true },
  workout1: { done: true },
  workout2: { done: true },
  water: { count: 128 },
  read: { done: true },
  photo: { done: true },
})
const attempt = (defId = hard.id): ChallengeInstance => ({
  id: 'first',
  defId,
  startDate: start,
  softMode: false,
  finishCounted: false,
  archived: false,
  days: {},
})
const goal = (): Goal => ({
  id: 'a',
  name: 'Sketch',
  emoji: '🎨',
  createdDate: start,
  archived: false,
  days: { '2026-12-31': true, '2027-01-01': true, '2027-01-02': true },
})
const pixel =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+kLioAAAAASUVORK5CYII='

test('local calendar math crosses DST, leap day and the new year', () => {
  const prior = process.env.TZ
  try {
    for (const tz of ['America/Chicago', 'America/Los_Angeles', 'Asia/Kolkata', 'Pacific/Auckland']) {
      process.env.TZ = tz
      for (const [before, after] of [
        ['2027-03-13', '2027-03-15'],
        ['2027-11-06', '2027-11-08'],
        ['2027-04-03', '2027-04-05'],
        ['2027-09-25', '2027-09-27'],
        ['2028-02-28', '2028-03-01'],
        ['2026-12-31', '2027-01-02'],
      ]) {
        assert.equal(addDays(before, 2), after, tz)
        assert.equal(addDays(after, -2), before, tz)
        assert.equal(dayNumFor(before, after), 3, tz)
      }
      assert.equal(toDateKey(new Date(2027, 0, 1, 0, 1)), start)
      assert.equal(toDateKey(new Date(2026, 11, 31, 23, 59)), '2026-12-31')
    }
  } finally {
    if (prior === undefined) delete process.env.TZ
    else process.env.TZ = prior
  }
})

test('75 Hard needs every check, both workouts and a full gallon', () => {
  assert.equal(hard.failMode, 'reset')
  assert.equal(tasksSatisfiedCount(hard, fullyLogged()), 6)
  assert.equal(isDayComplete(hard, undefined), false)
  for (const key of Object.keys(fullyLogged())) {
    const rec = fullyLogged()
    rec[key] = key === 'water' ? { done: true, count: 127 } : { rest: true }
    assert.equal(tasksSatisfiedCount(hard, rec), 5, key)
    assert.equal(isDayComplete(hard, rec), false, key)
  }
  assert.equal(isDayComplete(hard, { ...fullyLogged(), water: { count: 136 } }), true)
})

test('future start and incomplete today never count as past misses', () => {
  const run = attempt()
  run.days[start] = fullyLogged()
  assert.equal(firstFailDay(hard, run, '2026-12-31'), null)
  assert.equal(completedCount(hard, run, '2026-12-31'), 0)
  assert.equal(firstFailDay(hard, run, '2027-01-02'), null)
  assert.equal(challengeStreak(hard, run, '2027-01-02'), 1)
  assert.equal(firstFailDay(hard, run, '2027-01-03'), 2)
  assert.equal(challengeStreak(hard, run, '2027-01-03'), 0)
  run.days['2027-01-03'] = fullyLogged()
  assert.equal(firstFailDay(hard, run, '2027-01-04'), 2)
  assert.equal(challengeStreak(hard, run, '2027-01-04'), 1)
})

test('day 75 stays open until midnight and elapsed time cannot erase a miss', () => {
  const run = attempt()
  for (let n = 1; n <= 76; n++) run.days[keyForDayNum(start, n)] = fullyLogged()
  const last = '2027-03-16'
  const after = '2027-03-17'
  assert.equal(keyForDayNum(start, hard.durationDays), last)
  assert.equal(isFinished(hard, run, last), false)
  assert.equal(isFinished(hard, run, after), true)
  assert.equal(completedCount(hard, run, after), 75)
  assert.equal(challengeStreak(hard, run, after), 75)
  assert.equal(firstFailDay(hard, run, after), null)
  delete run.days[last]
  assert.equal(firstFailDay(hard, run, last), null)
  assert.equal(firstFailDay(hard, run, after), 75)
  assert.equal(completedCount(hard, run, after), 74)
  assert.equal(challengeStreak(hard, run, after), 0)
})

test('75 Soft detects a workout rest within its Monday–Sunday week', () => {
  const run = attempt(soft.id)
  const rest = {
    diet: { done: true },
    read: { done: true },
    water: { count: 3 },
    workout: { rest: true },
  }
  run.days['2027-01-03'] = rest
  assert.equal(soft.failMode, 'none')
  assert.equal(soft.recovery?.perWeek, 1)
  assert.equal(mondayOf('2027-01-03'), '2026-12-28')
  assert.equal(restUsedInWeek(run, 'workout', start), '2027-01-03')
  assert.equal(restUsedInWeek(run, 'workout', '2027-01-04'), null)
  assert.equal(isDayComplete(soft, rest), true)
  assert.equal(isDayComplete(soft, { ...rest, water: { count: 2.75 } }), false)
  assert.equal(isDayComplete(soft, { ...rest, read: { rest: true } }), false)
})

test('daily goal streak excludes pre-creation records and allows today to be pending', () => {
  assert.equal(goalStreak(goal(), '2027-01-02'), 2)
  assert.equal(goalStreak(goal(), '2027-01-03'), 2)
  assert.equal(goalStreak(goal(), '2027-01-04'), 0)
})

test('v1 migrates check-ins, partial water, photo and independent counter totals', () => {
  const parsed = parseBackup(
    JSON.stringify({
      startDate: start,
      softMode: true,
      days: {
        [start]: {
          diet: true,
          workout1: true,
          workout2: true,
          read: true,
          waterOz: 128,
          photoDone: true,
          photo: pixel,
        },
        '2027-01-02': { diet: true, waterOz: 24 },
      },
    }),
  )
  assert.equal(parsed.kind, 'v1')
  const result = convertV1(parsed.v1)
  assert.equal(result.instance.defId, hard.id)
  assert.equal(result.instance.softMode, true)
  assert.equal(result.instance.days['2027-01-02'].water.count, 24)
  assert.equal(result.tasksCompleted, 7)
  assert.equal(result.daysCompleted, 1)
  assert.equal(result.photos[result.instance.id + ':' + start], pixel)
  assert.throws(() => convertV1({ startDate: null, days: {} }))
})

test('v2 preserves archived attempts, goals, counters and photos while ignoring unknown state keys', () => {
  const state = emptyState()
  const run = attempt()
  run.archived = true
  run.days[start] = fullyLogged()
  state.instances[run.id] = run
  state.counters.tasksCompleted = 6
  state.counters.daysCompleted = 1
  state.goals.push(goal())
  const photos = { ['first:' + start]: pixel }
  const backup = buildBackup(state, photos)
  const raw = { ...backup, state: { ...backup.state, internalOnly: 'ignore' } }
  assert.deepEqual(parseBackup(JSON.stringify(raw)), { kind: 'v2', state, photos })
})

test('malformed or unsupported backups fail before restore', () => {
  const state = emptyState()
  const run = attempt()
  state.instances[run.id] = run
  const v2 = buildBackup(state, {})
  for (const sample of [
    null,
    {},
    { startDate: '2027-02-29', days: {} },
    { startDate: start, days: { [start]: { waterOz: -1 } } },
    { ...v2, version: 3 },
    { ...v2, photos: { x: 'data:text/html;base64,QQ==' } },
    { ...v2, state: { ...state, goals: [goal(), goal()] } },
    { ...v2, state: { ...state, counters: { ...state.counters, daysCompleted: 1.5 } } },
    { ...v2, state: { ...state, instances: { first: { ...run, defId: 'unknown' } } } },
    {
      ...v2,
      state: { ...state, instances: { first: { ...run, days: { [start]: { water: { count: -1 } } } } } },
    },
  ])
    assert.throws(() => parseBackup(JSON.stringify(sample)))
})
