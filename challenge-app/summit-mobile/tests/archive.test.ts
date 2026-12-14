import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, backup, validate } from '../lib/model.ts'
import { readArchive, encodeArchive, fitsWeb } from '../lib/core/archive.ts'
import { freezePlan, template } from '../lib/core/plan.ts'
import { startPlan } from '../lib/core/tracker.ts'
const day = '2027-01-01'
const zone = 'America/Chicago'
test('compatible archive, no implicit upgrade or unknown fields', () => {
  const s = initial()
  s.runs[0].days[day] = { water: { count: 120 } }
  s.journal[day] = { note: 'Test', mood: 2 }
  const text = JSON.stringify({
    data: s,
    format: 'summit-3',
    photos: { [s.runs[0].id + ':' + day]: 'data:image/png;base64,QQ==' },
  })
  assert.equal(backup(text).data.version, 3)
  const a = readArchive(text, zone)
  assert.deepEqual(readArchive(encodeArchive(a), zone), a)
  assert.deepEqual(a.data.runs, s.runs)
  assert.equal(a.data.version, 4)
  assert.throws(() => readArchive(text.replace('"count"', '"hidden":1,"count"'), zone))
  assert.throws(() => readArchive(text.replace('summit-3', 'summit-5'), zone))
  assert.throws(() => readArchive(text.replace('summit-3', 'summit-4'), zone))
  assert.throws(() => validate({ ...s, challenges: { attempts: [], activities: [], misses: [] } }))
  assert.throws(() => validate({ ...s, version: 4 }))
  const active = startPlan(s, freezePlan(template('walk28'), day, 'w', zone, 0))
  assert.deepEqual(backup(JSON.stringify({ format: 'summit-4', data: active, photos: {} })).data, active)
  assert.throws(() => validate({ ...active, challenges: { ...active.challenges, mystery: true } }))
  assert.throws(() =>
    validate({
      ...active,
      challenges: {
        ...active.challenges,
        attempts: [...active.challenges!.attempts, ...active.challenges!.attempts],
      },
    }),
  )
})
test('deterministic legacy migration retains photo references and UTF-8 sizes', () => {
  const text = JSON.stringify({
    startDate: day,
    days: { [day]: { photoDone: true, photo: 'data:image/png;base64,AA==' } },
  })
  const a = readArchive(text, zone)
  assert.deepEqual(readArchive(text, zone), a)
  assert.equal(a.photos[a.data.runs[0].id + ':' + day], 'data:image/png;base64,AA==')
  assert.equal(fitsWeb('é'.repeat(900000)), true)
  assert.equal(fitsWeb('é'.repeat(900001)), false)
})
