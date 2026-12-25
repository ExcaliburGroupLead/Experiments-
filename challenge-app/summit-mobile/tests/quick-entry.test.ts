import test from 'node:test'
import assert from 'node:assert/strict'
import { parseQuick, emptyPlanner, putTask, plannerSchema } from '../lib/core/planner.ts'

const day = '2027-01-01'
const cases = [
  ['Increase weekly reading by 10 pages', { title: 'Increase weekly reading by 10 pages', day }],
  ['Review notes from Monday', { title: 'Review notes from Monday', day }],
  ['Read 15 pages', { title: 'Read 15 pages', day }],
  ['Read 15 pages tomorrow at 7am', { title: 'Read 15 pages', day: '2027-01-02', time: '07:00' }],
  ['Review draft by 9:30 AM', { title: 'Review draft', day, time: '09:30' }],
  ['Review Monday notes', { title: 'Review Monday notes', day }],
  ['Review notes on Monday at 10', { title: 'Review notes', day: '2027-01-04', time: '10:00' }],
  ['Review notes next Monday by 10am', { title: 'Review notes', day: '2027-01-04', time: '10:00' }],
] as const

for (const [text, expected] of cases) {
  test(`quick entry preserves intent: ${text}`, () => {
    const parsed = parseQuick(text, day)
    assert.deepEqual(parsed, expected)
    const task = { ...parsed, id: 'synthetic', done: false, main: false, priority: 'normal' as const, tag: '', subtasks: [] }
    const saved = putTask(emptyPlanner(), task, day)
    const restored = plannerSchema.parse(JSON.parse(JSON.stringify(saved)))
    assert.deepEqual(restored.tasks[0], task)
  })
}
