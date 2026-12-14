import { test } from 'node:test'
import assert from 'node:assert/strict'
import { provider, type Metric } from '../lib/health/provider.ts'

test('a missing port keeps the manual path available without prompts', async () => {
  const p = provider(null)
  assert.equal(await p.available(), false)
  await p.request('workouts')
  assert.equal(await p.steps(0, 1000), null)
  assert.deepEqual(await p.workouts(0, 1000), [])
})

test('constructing a provider is inert and a request only forwards the selected metric', async () => {
  const requested: Metric[] = []
  const p = provider({
    available: async () => true,
    request: async (m) => {
      requested.push(m)
    },
    steps: async (start, end) => {
      assert.deepEqual([start, end], [0, 1000])
      return null
    },
    workouts: async (start, end) => {
      assert.deepEqual([start, end], [0, 1000])
      return []
    },
  })
  assert.equal(await p.available(), true)
  assert.deepEqual(requested, [])
  await p.request('steps')
  assert.deepEqual(requested, ['steps'])
  assert.equal(await p.steps(0, 1000), null)
  assert.deepEqual(await p.workouts(0, 1000), [])
  assert.deepEqual(requested, ['steps'])
})
