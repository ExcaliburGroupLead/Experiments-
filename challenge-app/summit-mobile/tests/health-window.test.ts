import { test } from 'node:test'
import assert from 'node:assert/strict'
import { windowFor } from '../lib/health/window.ts'
import { blank, effective, readSteps } from '../lib/health/steps.ts'

const zone = 'America/Chicago'
function hours(day: string, location = zone, cutoff = 0) {
  const w = windowFor(day, location, cutoff)
  return (w.endMs - w.startMs) / 3600000
}

test('independent calendar boundaries handle spring and autumn in Chicago', () => {
  assert.equal(hours('2027-03-14'), 23)
  assert.equal(hours('2027-11-07'), 25)
  // A nonexistent 02:00 advances to 03:00. A repeated 01:00 selects the earlier one.
  assert.equal(windowFor('2027-03-14', zone, 2).startMs, Date.parse('2027-03-14T08:00:00Z'))
  assert.equal(windowFor('2027-11-07', zone, 1).startMs, Date.parse('2027-11-07T06:00:00Z'))
  assert.equal(windowFor('2027-11-07', zone, 2).startMs, Date.parse('2027-11-07T08:00:00Z'))
  assert.equal(hours('2027-03-13', zone, 4), 23)
  assert.equal(hours('2027-11-06', zone, 4), 25)
})

test('non-hour offsets and a 30-minute seasonal gap use the first real minute', () => {
  assert.equal(hours('2027-04-04', 'Australia/Lord_Howe'), 24.5)
  assert.equal(hours('2027-10-03', 'Australia/Lord_Howe'), 23.5)
  assert.equal(windowFor('2027-10-03', 'Australia/Lord_Howe', 2).startMs, Date.parse('2027-10-02T15:30:00Z'))
  assert.equal(windowFor('2028-02-29', 'Asia/Kathmandu', 6).startMs, Date.parse('2028-02-29T00:15:00Z'))
})

test('adjacent half-open windows meet exactly, even when traveling or crossing a year boundary', () => {
  const prior = windowFor('2026-12-31', zone, 3)
  const travel = windowFor('2027-01-01', 'Asia/Tokyo', 3)
  assert.notEqual(prior.endMs, travel.startMs)
  assert.equal(prior.endMs, Date.parse('2027-01-01T09:00:00Z'))
  assert.equal(prior.endMs, windowFor('2027-01-01', zone, 3).startMs)
  for (const cutoff of [0, 1, 2, 3, 4, 5, 6]) {
    assert.equal(windowFor('2027-11-06', zone, cutoff).endMs, windowFor('2027-11-07', zone, cutoff).startMs)
    assert.equal(windowFor('2027-03-13', zone, cutoff).endMs, windowFor('2027-03-14', zone, cutoff).startMs)
  }
})

test('bad date, zone and cutoff cannot silently use the device clock', () => {
  for (const d of ['2027-02-29', '2027-01-32', '01/01/2027', '2027-1-1'])
    assert.throws(() => windowFor(d, zone, 0))
  for (const z of ['', 'America/Nowhere', '+03:00']) assert.throws(() => windowFor('2027-01-01', z, 0))
  for (const n of [-1, 7, 2.5, NaN]) assert.throws(() => windowFor('2027-01-01', zone, n))
})

test('replace snapshots, including lower totals, without touching a manual override', () => {
  const s = readSteps(blank, 8025)
  assert.equal(effective(readSteps(s, 8025)), 8025)
  assert.equal(effective(readSteps(s, 7900)), 7900)
  assert.equal(effective(readSteps({ ...s, manual: 8200 }, null)), 8200)
  const updated = readSteps({ ...s, manual: 0 }, 8500)
  assert.equal(effective(updated), 0)
  assert.equal(effective({ ...updated, manual: null }), 8500)
  assert.equal(s.health, 8025)
  assert.equal(blank.health, null)
})

test('an empty result means unknown, never zero or deletion', () => {
  const stale = readSteps(readSteps(blank, 8025), null)
  assert.equal(stale.health, 8025)
  assert.equal(stale.stale, true)
  assert.equal(effective(stale), null)
  assert.equal(effective(readSteps(blank, null)), null)
  assert.equal(effective(readSteps(stale, 0)), 0)
  assert.equal(readSteps(stale, 0).stale, false)
  for (const n of [-1, 2.5, NaN, Infinity]) assert.throws(() => readSteps(blank, n))
})
