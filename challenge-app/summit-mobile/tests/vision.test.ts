import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  emptyVision,
  visionSchema,
  answerPrompt,
  putWish,
  setCompletion,
  removeWish,
  saveSnapshot,
  removeSnapshot,
  visionSummary,
  compareVision,
  suggestedGoal,
  canSnapshot,
} from '../lib/core/vision.ts'

const d = '2027-01-01'
test('empty Vision has no milestones or generated answers', () => {
  const v = emptyVision()
  assert.equal(visionSummary(v).answered, 0)
  assert.equal(canSnapshot(v), false)
  assert.throws(() => saveSnapshot(v, 'nothing', d))
  assert.throws(() => putWish(v, 'one', '     '))
  assert.throws(() => putWish(v, 'one', 'a'.repeat(121)))
  assert.throws(() => answerPrompt(v, 'craft', 'a'.repeat(401)))
  const updated = answerPrompt(v, 'craft', '  Learn to sketch  ')
  assert.equal(updated.answers.craft, 'Learn to sketch')
  assert.equal(visionSummary(updated).answered, 1)
  assert.equal(canSnapshot(updated), true)
  assert.equal(v.answers.craft, '')
})

test('each snapshot keeps its own copy of the answers and dated bucket list', () => {
  const v = putWish(answerPrompt(emptyVision(), 'body', 'Hike'), 'walk', 'Walk 10K')
  const saved = saveSnapshot(v, 'before', d)
  const original = saved.snapshots[0]
  assert.equal(canSnapshot(saved), false)
  assert.ok(Object.isFrozen(original.wishes[0]))
  assert.throws(() => {
    original.answers.body = 'Changed'
  })
  assert.ok(!Object.isFrozen(v.wishes[0]))
  const done = setCompletion(saved, 'walk', d)
  assert.equal(visionSummary(done).done, 1)
  assert.equal(visionSummary(original).done, 0)
  assert.deepEqual(setCompletion(done, 'walk'), saved)
  const edited = putWish(answerPrompt(done, 'body', 'Run'), 'walk', 'Run 10K')
  assert.equal(edited.wishes[0].completedOn, d)
  assert.equal(compareVision(original, edited).changed, 2)
  const next = saveSnapshot(edited, 'after', d)
  assert.equal(next.snapshots.length, 2)
  assert.equal(original.answers.body, 'Hike')
  assert.equal(original.wishes[0].title, 'Walk 10K')
  const removed = putWish(removeWish(next, 'walk'), 'run', 'Local race')
  assert.equal(compareVision(original, removed).changed, 3)
  const single = removeSnapshot(removed, 'before')
  assert.equal(single.snapshots[0].id, 'after')
  assert.deepEqual(single.wishes, removed.wishes)
  assert.deepEqual(single.answers, removed.answers)
  assert.equal(canSnapshot(single), true)
  assert.deepEqual(visionSchema.parse(JSON.parse(JSON.stringify(single))), single)
})

test('reject malformed restore records including duplicate IDs and broken snapshot dates', () => {
  const v = putWish(emptyVision(), 'book', 'Publish a book')
  const a = saveSnapshot(v, 'edition', d)
  assert.throws(() => saveSnapshot(a, 'edition', d))
  assert.throws(() => saveSnapshot(a, 'new', '2027-02-29'))
  assert.throws(() => setCompletion(v, 'book', 'not-a-day'))
  for (const patch of [
    { unexpected: true },
    { answers: { ...v.answers, unknown: 'text' } },
    { wishes: [...v.wishes, ...v.wishes] },
    { snapshots: [...a.snapshots, ...a.snapshots] },
    { snapshots: [{ ...a.snapshots[0], unknown: 'text' }] },
    { wishes: [{ ...v.wishes[0], completedOn: '2027-02-29' }] },
  ]) {
    assert.throws(() => visionSchema.parse({ ...v, ...patch }))
  }
})

test('goal suggestions fit one line and preserve context without splitting emoji', () => {
  assert.deepEqual(suggestedGoal('See the stars'), { title: 'See the stars' })
  const notes = 'Trek in the Alps\nBook a trip'
  assert.deepEqual(suggestedGoal(notes), { title: 'Trek in the Alps Book a trip', notes })
  const long = 'a'.repeat(119) + '🗻'
  assert.deepEqual(suggestedGoal(long), { title: 'a'.repeat(119), notes: long })
})
