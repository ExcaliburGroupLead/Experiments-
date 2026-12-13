import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test, type TestContext } from 'node:test'
import { changeTask, connect, csv, localDates } from '../lib/device.ts'
import { backup, initial, items, newRun, week, type State } from '../lib/model.ts'

// Exercise the production SQL and its transactions on a real SQLite file.
// The device store uses positional text bindings only.
function asExpo(db: DatabaseSync): Parameters<typeof connect>[0] {
  const bind = (args: unknown[]) =>
    args.map((arg) => {
      if (typeof arg !== 'string') throw Error('Expected a positional string parameter')
      return arg
    })
  return {
    execSync: (sql) => db.exec(sql),
    runSync(sql: string, ...args: unknown[]) {
      const result = db.prepare(sql).run(...bind(args))
      return { lastInsertRowId: Number(result.lastInsertRowid), changes: Number(result.changes) }
    },
    getFirstSync<T>(sql: string, ...args: unknown[]) {
      return (db.prepare(sql).get(...bind(args)) as T | undefined) ?? null
    },
    getAllSync<T>(sql: string, ...args: unknown[]) {
      return db.prepare(sql).all(...bind(args)) as T[]
    },
    withTransactionSync(task) {
      db.exec('BEGIN')
      try {
        task()
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
  }
}

function device(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'summit-test-'))
  const file = join(dir, 'habits.db')
  let db = new DatabaseSync(file)
  t.after(() => {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })
  return {
    store: connect(asExpo(db)),
    exec: (sql: string) => db.exec(sql),
    reopen() {
      db.close()
      db = new DatabaseSync(file)
      return connect(asExpo(db))
    },
  }
}

// Use a past attempt so photo check-ins never depend on a particular device clock.
const first = '2020-01-01'
const second = '2020-01-02'
const plan = (): State => ({ ...initial(), runs: [newRun(first, 'hard75', '2019-12-31')] })
const white = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
const black = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUQAOw=='

test('first launch creates one persistent plan and preserves check-ins, notes and preferences', (t) => {
  const { store, reopen } = device(t)
  const fresh = store.load()
  assert.equal(fresh.runs[0].startDate, '2027-01-01')
  assert.deepEqual(fresh.runs[0].days, {})
  const reopened = reopen()
  assert.deepEqual(reopened.load(), fresh)
  const date = fresh.runs[0].startDate
  const key = fresh.runs[0].id + ':water'
  const edited = changeTask(fresh, date, key, 'plus', false, date)
  assert.equal(edited.runs[0].days[date].water.count, 8)
  assert.equal(changeTask(edited, date, key, 'toggle', false, '2026-12-31'), edited)
  const saved = reopened.save({
    ...edited,
    profile: 'Avery',
    rollover: 4,
    journal: { [date]: { note: 'Day one 🏔️', mood: 4 } },
  })
  reopened.set('preference', '8:30')
  assert.throws(() => reopened.save({ ...saved, rollover: -1 }))
  const after = reopen()
  assert.deepEqual(after.load(), saved)
  assert.equal(after.get('preference'), '8:30')
})

test('local CSV collects logged dates once and escapes custom goal titles', () => {
  const state = plan()
  state.habits.push({
    id: 'goal',
    title: '=Save "more", monthly',
    kind: 'total',
    target: 200,
    step: 1,
    unit: 'USD',
    start: first,
    icon: 'money',
    weekdays: week,
    archived: false,
    logs: { [second]: 25 },
  })
  state.journal = { [second]: { note: 'Private note', mood: 3 } }
  const logged = changeTask(state, first, state.runs[0].id + ':read', 'toggle', false, first)
  assert.deepEqual(localDates(logged), [first, second])
  const output = csv(logged)
  assert.ok(output.includes('"2020-01-01","75 Hard","Read 10 pages","1","","1","Done"'))
  assert.ok(
    output.includes(`"2020-01-02","Goal","'=Save ""more"", monthly","25","USD","200","Manual entry"`),
  )
  assert.ok(!output.includes('Private note'))
})

test('a photo and checkmark persist together, while removing the image leaves the checkmark', (t) => {
  const { store, reopen } = device(t)
  const state = store.save(plan())
  const id = state.runs[0].id + ':' + first
  const checked = store.savePhoto(state, id, white, true)
  assert.equal(items(checked, first).find((x) => x.task === 'photo')?.done, true)
  const next = reopen()
  assert.deepEqual(next.load(), checked)
  assert.deepEqual({ ...next.photos() }, { [id]: white })
  assert.ok(!next.get('state')?.includes(white))
  next.savePhoto(checked, id, black, true)
  assert.deepEqual({ ...next.photos() }, { [id]: black })
  next.savePhoto(checked, id, null)
  const after = reopen()
  assert.deepEqual(after.photos(), {})
  assert.deepEqual(after.load(), checked)
})

test('invalid imports and closed-day photo check-ins leave the device unchanged', (t) => {
  const { store, reopen } = device(t)
  const saved = store.save(plan())
  const run = saved.runs[0].id
  const candidate = { ...saved, profile: 'Imported' }
  for (const album of [
    { ['missing:' + first]: white },
    { [run + ':2020-02-31']: white },
    { [run + ':' + first]: 'data:text/html;base64,QQ==' },
  ]) {
    assert.throws(() => store.restore(candidate, album))
  }
  assert.throws(() => store.restore({ ...candidate, rollover: 8 }))
  assert.throws(() => store.savePhoto(saved, run + ':2019-12-30', white, true))
  const after = reopen()
  assert.deepEqual(after.load(), saved)
  assert.deepEqual(after.photos(), {})
  assert.throws(() => after.undo(), /No saved restore point/)
})

test('importing a backup merges photos and persists a single-use undo across restarts', (t) => {
  const { store, reopen } = device(t)
  const original = store.save(plan())
  const run = original.runs[0].id
  const a = run + ':' + first,
    b = run + ':' + second,
    c = run + ':2020-01-03'
  store.savePhoto(original, a, white)
  store.savePhoto(original, b, black)
  const { data, photos } = backup(
    JSON.stringify({
      format: 'summit-3',
      data: { ...original, profile: 'Imported' },
      photos: { [b]: white, [c]: black },
    }),
  )
  assert.deepEqual(store.restore(data, photos), data)
  const imported = reopen()
  assert.deepEqual(imported.load(), data)
  assert.deepEqual({ ...imported.photos() }, { [a]: white, [b]: white, [c]: black })
  assert.deepEqual(imported.undo(), original)
  const reverted = reopen()
  assert.deepEqual(reverted.load(), original)
  assert.deepEqual({ ...reverted.photos() }, { [a]: white, [b]: black })
  assert.throws(() => reverted.undo(), /No saved restore point/)
})

test('a failed second import rolls back partial writes and preserves the previous undo point', (t) => {
  const { store, reopen, exec } = device(t)
  const original = store.save(plan())
  const run = original.runs[0].id
  const a = run + ':' + first,
    b = run + ':' + second
  store.savePhoto(original, a, white)
  const current = store.restore({ ...original, profile: 'Imported' }, { [a]: black })
  exec(`CREATE TEMP TRIGGER reject_second BEFORE INSERT ON pictures
    WHEN NEW.id LIKE '%:2020-01-02' BEGIN SELECT RAISE(ABORT, 'photo write failed'); END;`)
  assert.throws(
    () => store.restore({ ...current, profile: 'Second' }, { [a]: white, [b]: white }),
    /photo write failed/,
  )
  const after = reopen()
  assert.deepEqual(after.load(), current)
  assert.deepEqual({ ...after.photos() }, { [a]: black })
  assert.deepEqual(after.undo(), original)
  assert.deepEqual({ ...after.photos() }, { [a]: white })
})

test('failed state writes roll back photo changes and allow retrying undo', (t) => {
  const { store, reopen, exec } = device(t)
  const original = store.save(plan())
  const id = original.runs[0].id + ':' + first
  const imported = store.restore({ ...original, profile: 'Imported' }, { [id]: white })
  exec(`CREATE TEMP TRIGGER reject_state BEFORE INSERT ON values_local
    WHEN NEW.name = 'state' BEGIN SELECT RAISE(ABORT, 'state write failed'); END;`)
  assert.throws(() => store.savePhoto(imported, id, black, true), /state write failed/)
  assert.deepEqual({ ...store.photos() }, { [id]: white })
  assert.throws(() => store.undo(), /state write failed/)
  const after = reopen()
  assert.deepEqual(after.load(), imported)
  assert.deepEqual({ ...after.photos() }, { [id]: white })
  assert.deepEqual(after.undo(), original)
  assert.deepEqual(after.photos(), {})
})

test('a different attempt exports only its own photos and undo restores the previous gallery', (t) => {
  const { store, reopen } = device(t)
  const original = store.save(plan())
  const oldId = original.runs[0].id + ':' + first
  store.savePhoto(original, oldId, white)
  store.restore(original)
  assert.deepEqual({ ...store.photos() }, { [oldId]: white })
  const next = plan()
  const newId = next.runs[0].id + ':' + second
  store.restore(next, { [newId]: black })
  const imported = reopen()
  const encoded = JSON.stringify({
    format: 'summit-3',
    data: imported.load(),
    photos: imported.photos(),
  })
  const { data, photos } = backup(encoded)
  assert.deepEqual(photos, { [newId]: black })
  const another = device(t)
  another.store.load()
  another.store.restore(data, photos)
  const copied = another.reopen()
  assert.deepEqual(copied.load(), next)
  assert.deepEqual({ ...copied.photos() }, { [newId]: black })
  assert.deepEqual(imported.undo(), original)
  assert.deepEqual({ ...imported.photos() }, { [oldId]: white })
})
