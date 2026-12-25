import test from 'node:test'
import assert from 'node:assert/strict'
import { taskReminders, reminderKeys, reminderKey, dueTime } from '../lib/taskReminders.ts'

const task = { id: 'k1', day: '2027-06-01', time: '15:05', done: false, title: 'Private details' }
const key = reminderKey(task)!
const start = new Date(2027, 5, 1, 14, 30).valueOf()

function phone() {
  const pending = new Set(['summit-evening'])
  const state = {
    prompts: 0,
    schedules: 0,
    granted: true,
    now: start,
    async pending() {
      return [...pending]
    },
    async requestAccess() {
      state.prompts++
      return state.granted
    },
    async schedule(alert: { identifier: string; date: Date; content: { title: string; body: string } }) {
      assert(!JSON.stringify(alert).includes(task.title))
      assert.equal(alert.date.getTime(), new Date(2027, 5, 1, 15, 5).getTime())
      assert.equal(alert.content.title, 'Summit')
      pending.add(alert.identifier)
      state.schedules++
    },
    async cancel(id: string) {
      pending.delete(id)
    },
  }
  const create = (sandbox = false) => taskReminders(state, sandbox, () => state.now)
  return { pending, state, create }
}

test('only explicit opt-in prompts, only once per enabled task, and data stays on device', async () => {
  const { state, pending, create } = phone()
  const alerts = create()
  await alerts.reconcile(reminderKeys([task]))
  assert.equal(state.prompts, 0)
  assert.equal(state.schedules, 0)
  await Promise.all([alerts.change(key, true), alerts.change(key, true)])
  assert.equal(state.prompts, 1)
  assert.equal(state.schedules, 1)
  const restarted = create()
  await restarted.reconcile(key)
  assert(restarted.read().active.has(key))
  await restarted.change(key, false)
  assert.equal(state.prompts, 1)
  assert.deepEqual([...pending], ['summit-evening'])
})

test('edits, moving, closing, deleting and restoring cancel only stale alerts in this database', async () => {
  const { state, pending, create } = phone()
  const device = create()
  await device.reconcile(key)
  await device.change(key, true)
  const preview = create(true)
  for (const next of [
    [{ ...task, time: '15:06' }],
    [{ ...task, day: '2027-06-02' }],
    [{ ...task, time: undefined }],
    [{ ...task, done: true }],
    [],
    undefined,
  ]) {
    await preview.reconcile(key)
    assert(!preview.read().active.has(key))
    await preview.change(key, true)
    assert.equal(pending.size, 3)
    const count = state.schedules
    await preview.reconcile(reminderKeys(next))
    assert.equal(state.schedules, count)
    assert.equal(preview.read().active.size, 0)
    assert.equal(pending.size, 2)
  }
  await device.reconcile(key)
  assert(device.read().active.has(key))
  assert(pending.has('summit-evening'))
})

test('denied permissions, invalid clocks and past times never register alerts', async () => {
  const { state, create } = phone()
  const alerts = create()
  assert.equal(reminderKey({ ...task, time: '25:45' }), undefined)
  state.granted = false
  await alerts.reconcile(key)
  assert.equal(await alerts.change(key, true), 'denied')
  state.now = dueTime(key)
  assert.equal(await alerts.change(key, true), 'expired')
  assert.equal(state.prompts, 1)
  assert.equal(state.schedules, 0)
})

test('a stale permission response cannot resurrect a deleted task', async () => {
  const { state, create } = phone()
  const alerts = create()
  await alerts.reconcile(key)
  state.requestAccess = async () => {
    void alerts.reconcile('')
    return true
  }
  assert.equal(await alerts.change(key, true), 'expired')
  assert.equal(state.schedules, 0)
})

test('unavailable scheduler reads still allow cleanup and a failed cancellation can be retried', async () => {
  const { state, create, pending } = phone()
  const alerts = create()
  await alerts.reconcile(key)
  await alerts.change(key, true)
  const list = state.pending
  state.pending = async () => {
    throw Error('List failed')
  }
  await alerts.reconcile('')
  assert(alerts.read().unavailable)
  assert.deepEqual([...pending], ['summit-evening'])
  state.pending = list
  await alerts.reconcile(key)
  await alerts.change(key, true)
  const cancel = state.cancel
  state.cancel = async () => {
    throw Error('Cancel failed')
  }
  assert((await alerts.reconcile('')).failed)
  state.cancel = cancel
  assert(!(await alerts.reconcile('')).failed)
  assert.deepEqual([...pending], ['summit-evening'])
})

test('quick-entry drafts never opt into native alerts, including explicit clocks', async () => {
  const { parseQuick } = await import('../lib/core/planner.ts')
  const { state, create } = phone()
  const alerts = create()
  state.now = new Date('2026-12-31T12:00:00Z').valueOf()
  const drafts = ['Increase weekly reading by 10 pages', 'Review notes from Monday', 'Read 15 pages tomorrow at 7am', 'Review draft by 9:30 AM']
    .map((text, i) => ({ ...parseQuick(text, '2027-01-01'), id: 'draft' + i, done: false }))
  assert.equal(reminderKey(drafts[0]), undefined)
  assert.equal(reminderKey(drafts[1]), undefined)
  await alerts.reconcile(reminderKeys(drafts))
  assert.equal(state.prompts, 0)
  assert.equal(state.schedules, 0)
  assert.equal(alerts.read().active.size, 0)
})
