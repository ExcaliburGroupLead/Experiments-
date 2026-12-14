import assert from 'node:assert/strict'
import test from 'node:test'
import { addDays } from '../lib/dates.ts'
import { initial, newRun, type Run } from '../lib/model.ts'
import { applyMove, checkMove, previewMove } from '../lib/core/schedule.ts'

const start = '2027-01-01'
const hard: Run = {
  ...newRun(start, 'hard75', '2026-12-13'),
  days: {
    '2027-03-16': { read: { done: true } },
    '2027-01-02': { water: { count: 8 } },
    '2026-12-19': { diet: { done: true } },
    '2027-01-01': { diet: { done: true } },
  },
}
const rest = { workout: { rest: true } }
const soft: Run = {
  ...newRun(start, 'soft75', '2026-12-13'),
  days: { '2026-12-31': rest, '2027-01-02': rest },
}

test('Day 75 stays inclusive, and a move cannot leave any check-in beyond it', () => {
  assert.equal(checkMove(hard, start, 75).error, null)
  assert.equal(checkMove(hard, '2026-12-31', 75).error, 'outside')
  assert.equal(checkMove(hard, start, 74).error, 'outside')
  assert.equal(checkMove(hard, '2026-12-31', 76).error, null)
})

test('one Soft rest per Monday–Sunday week for each of practice and official', () => {
  assert.equal(checkMove(soft, '2026-12-31', 75).error, 'rest')
  assert.equal(checkMove(soft, '2027-01-03', 75).error, 'rest')
  assert.equal(checkMove(soft, '2027-01-02', 75).error, null)
  assert.deepEqual(checkMove(soft, '2027-01-02', 75).toPractice, [])
  const boundary = { ...soft, days: { '2027-01-03': rest, '2027-01-04': rest } }
  assert.equal(checkMove(boundary, '2027-01-02', 75).error, null)
})

test('preview separates newly affected dates from existing practice in date order', () => {
  const move = checkMove(hard, '2027-01-03', 75)
  assert.deepEqual(move.toPractice, ['2027-01-01', '2027-01-02'])
  assert.deepEqual(checkMove(hard, '2027-01-02', 75).toPractice, ['2027-01-01'])
  const identity = (date: string) => date
  const later = previewMove(hard, '2027-01-03', 75, identity)
  assert.match(later.impact, /2027-01-01.*2027-01-02/)
  assert.doesNotMatch(later.impact, /2026-12-19/)
  const earlier = previewMove(
    { ...hard, days: { '2026-12-19': hard.days['2026-12-19'] } },
    '2026-12-19',
    75,
    identity,
  )
  assert.match(earlier.impact, /2026-12-19/)
})

test('reject impossible dates, out-of-range attempts and invalid durations, even for new runs', () => {
  for (const day of ['', '2027-1-01', '1899-12-31', '2027-02-29', '2199-12-31'])
    assert.equal(checkMove(undefined, day, 75).error, 'invalid')
  assert.equal(checkMove(hard, '2199-12-31', 75).error, 'invalid')
  for (const length of [0, -1, 2.5, 366, Infinity, NaN])
    assert.equal(checkMove(undefined, start, length).error, 'invalid')
  assert.equal(checkMove(undefined, '2028-02-29', 1).error, null)
  assert.equal(checkMove(undefined, addDays('2199-12-31', -74), 75).error, null)
  assert.equal(checkMove({ ...hard, archived: true }, start, 75).error, 'invalid')
})

test('save validates again and rejects stale, archived, unchanged and unsafe requests without writes', () => {
  const state = { ...initial(), runs: [hard, soft] }
  const archived = { ...soft, archived: true }
  const archivedState = { ...state, runs: [archived] }
  assert.equal(applyMove(archivedState, archived, '2027-01-02', 75, start), archivedState)
  assert.equal(applyMove(state, { ...hard, days: {} }, '2027-01-03', 75, start), state)
  assert.equal(applyMove(state, hard, start, 75, start), state)
  assert.equal(applyMove(state, hard, '2026-12-31', 75, start), state)
  assert.equal(applyMove(state, soft, '2027-01-03', 75, start), state)
  const next = applyMove(state, hard, '2027-01-03', 75, start)
  assert.equal(next.runs[0].startDate, '2027-01-03')
  assert.equal(next.runs[0].practice, '2026-12-13')
  assert.equal(next.runs[0].days, hard.days)
  assert.equal(next.runs[1], soft)
  assert.equal(hard.startDate, start)
})
