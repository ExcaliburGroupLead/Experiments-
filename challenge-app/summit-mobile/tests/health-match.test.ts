import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Workout } from '../lib/health/provider.ts'
import { match, gapMs } from '../lib/health/match.ts'

const startMs = Date.parse('2027-01-05T08:00:00Z')
const w: Workout = {
  id: 'synthetic-first',
  startMs,
  endMs: startMs + 2700000,
  durationSec: 2700,
  indoor: false,
}
const ok = { continuous: true, outdoor: true, spacingConfirmed: true, day: '2027-01-05' }
const second = (ms: number): Workout => ({
  ...w,
  id: 'synthetic-next',
  startMs: w.endMs + ms,
  endMs: w.endMs + ms + 2700000,
})

test('strict sessions need a full 45 minutes and a single long session cannot be split', () => {
  assert.equal(match({ ...w, durationSec: 2699 }, [], ok, 'either'), 'short')
  assert.equal(match({ ...w, durationSec: 2699.999 }, [], ok, 'either'), 'short')
  assert.equal(match(w, [], ok, 'either'), 'eligible')
  assert.equal(match({ ...w, durationSec: 5400 }, [w], ok, 'either'), 'duplicate')
  const long = { ...w, durationSec: 5400, endMs: w.startMs + 5400000 }
  assert.equal(match(long, [], ok, 'outdoor'), 'eligible')
  assert.equal(match(long, [long], ok, 'either'), 'duplicate')
})

test('overlap takes precedence over the gap, irrespective of which workout was assigned first', () => {
  assert.equal(match({ ...w, id: 'synthetic-other' }, [w], ok, 'outdoor'), 'overlap')
  assert.equal(match(second(-1), [w], ok, 'either'), 'overlap')
  assert.equal(match(w, [second(-1)], ok, 'either'), 'overlap')
  assert.equal(match(second(0), [w], ok, 'either'), 'gap')
  assert.equal(match(second(10799999), [w], ok, 'either'), 'gap')
  assert.equal(match(w, [second(10799999)], ok, 'either'), 'gap')
  assert.equal(match(second(10800000), [w], ok, 'outdoor'), 'eligible')
  assert.equal(match(w, [second(10800000)], ok, 'outdoor'), 'eligible')
  assert.equal(gapMs(w, second(10800000)), 10800000)
  assert.equal(gapMs(second(10800000), w), 10800000)
})

test('duration never attests continuity, spacing or outdoor conditions', () => {
  assert.equal(match({ ...w, indoor: null }, [], { ...ok, outdoor: false }, 'outdoor'), 'confirm')
  assert.equal(match({ ...w, indoor: null }, [], ok, 'outdoor'), 'eligible')
  assert.equal(match({ ...w, indoor: true }, [], ok, 'outdoor'), 'confirm')
  assert.equal(match({ ...w, indoor: true }, [], { ...ok, outdoor: false }, 'either'), 'eligible')
  assert.equal(match(w, [], { ...ok, continuous: false }, 'either'), 'confirm')
  assert.equal(match(second(10800000), [w], { ...ok, spacingConfirmed: false }, 'either'), 'confirm')
  assert.equal(match(w, [], { ...ok, day: '' }, 'either'), 'confirm')
})

test('impossible measurements are never automatically eligible', () => {
  for (const patch of [
    { id: '' },
    { startMs: NaN },
    { durationSec: Infinity },
    { durationSec: 5400 },
    { endMs: w.startMs },
  ])
    assert.notEqual(match({ ...w, ...patch }, [], ok, 'outdoor'), 'eligible')
})
