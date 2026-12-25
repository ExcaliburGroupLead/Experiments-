import { DatabaseSync } from 'node:sqlite'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initial, validate } from '../lib/model.ts'

const fileUrl = (path) => new URL('../' + path, import.meta.url)

const db = new DatabaseSync(':memory:')
db.exec(await readFile(fileUrl('drizzle/0000_records.sql'), 'utf8'))
const migration = await readFile(fileUrl('drizzle/0001_summit_archive.sql'), 'utf8')
db.exec(migration)
const env = {
  DB: {
    prepare(sql) {
      const stmt = db.prepare(sql)
      return {
        first() {
          return stmt.get()
        },
        bind(...args) {
          return {
            first() {
              return stmt.get(...args)
            },
            run() {
              return { meta: stmt.run(...args) }
            },
          }
        },
      }
    },
  },
}
// Load the route against SQLite and the hook's in-memory queue without a
// browser. Only the Cloudflare binding, React import and dev flag are stubbed.
async function load(path, exports, bindings = {}) {
  const src = await readFile(fileUrl(path), 'utf8')
  const code = stripTypeScriptTypes(
    src
      .replace(/^import .*$/gm, '')
      .replaceAll('export ', '')
      .replace('import.meta', '({env:{DEV:false}})'),
  )
  const factory = new Function(...Object.keys(bindings), code + '\n return ' + exports)
  return factory(...Object.values(bindings))
}
const api = await load('app/api/records/route.ts', '{GET, PUT}', { env, validate })
const createStore = await load('lib/useSync.ts', 'createStore')
const make = (method, id, params = {}, body) =>
  api[method](
    new Request('https://example.invalid/api/records', {
      method,
      headers: {
        ...(id ? { 'oai-authenticated-user-id': id } : {}),
        'oai-authenticated-user-full-name': 'Chlo%C3%A9%20Taylor',
        'oai-authenticated-user-full-name-encoding': 'percent-encoded-utf-8',
        'sec-fetch-site': 'same-origin',
        ...params,
      },
      body,
    }),
  )
const owner = 'account-a'
const waitFor = async (fn) => {
  for (let i = 0; i < 1000; i++) {
    if (fn()) return
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
  throw new Error('Wait failed')
}
test('auth, isolated scopes, size, schema, stale edits, replay after disconnect', async () => {
  assert.equal((await make('GET', '')).status, 401)
  const { version, scope, data, name } = await (await make('GET', owner)).json()
  assert.equal(version, 0)
  assert.equal(data, null)
  assert.equal(name, 'Chloé T')
  const headers = { 'content-type': 'application/json', 'x-summit-scope': scope, 'x-summit': '1' }
  const fresh = initial()
  const body = JSON.stringify({ version, data: fresh })
  const put = (h, b = body, id = owner) => make('PUT', id, h, b).then((x) => x.status)
  assert.equal(await put(headers, body, 'account-b'), 401)
  assert.equal(await put({ ...headers, 'sec-fetch-site': 'cross-site' }), 403)
  assert.equal(await put({ ...headers, 'x-summit': '' }), 403)
  assert.equal(await put(headers, '{'), 400)
  assert.equal(await put(headers, 'x'.repeat(1810000)), 413)
  assert.equal(await put(headers, '{"version":0,"data":{}}'), 400)
  assert.equal(await put(headers, JSON.stringify({ version, data: { ...fresh, extra: true } })), 400)
  assert.equal(await put(headers), 200)
  assert.equal(await put(headers), 200)
  assert.equal(await put(headers, JSON.stringify({ version, data: { ...fresh, profile: 'other' } })), 409)
  assert.equal((await make('GET', owner, { 'x-summit-version': '1' })).status, 204)
  const check = await (await make('GET', owner)).json()
  assert.equal(check.version, 1)
  assert.equal(check.data.extra, undefined)
  assert.equal((await (await make('GET', 'account-b')).json()).version, 0)
})
test('serialized updates, offline retries after committed PUT, conflict and reload', async (t) => {
  const prior = globalThis.fetch
  t.after(() => {
    globalThis.fetch = prior
  })
  let lose = false
  const id = 'account-c'
  globalThis.fetch = async (url, opts) => {
    const response = await make(opts.method, id, opts.headers, opts.body)
    if (lose && opts.method === 'PUT') {
      lose = false
      throw new TypeError('connection lost')
    }
    return response
  }
  const a = createStore(initial, validate)
  const b = createStore(initial, validate)
  const count = () => a.snapshot().data.profile.length
  a.retry()
  b.retry()
  await waitFor(() => [a, b].every((store) => store.snapshot().status === 'saved'))
  assert.deepEqual(a.snapshot().data.runs, b.snapshot().data.runs)
  for (let i = 0; i < 20; i++) a.update((x) => ({ ...x, profile: x.profile + 'a' }))
  assert.equal(count(), 20)
  await waitFor(() => !a.dirty())
  b.update((x) => ({ ...x, profile: 'b' }))
  await waitFor(() => b.snapshot().status === 'conflict')
  assert.equal(b.snapshot().data.profile, 'b')
  assert.equal(b.dirty(), true)
  b.reload()
  await waitFor(() => b.snapshot().status === 'saved')
  assert.equal(b.snapshot().data.profile.length, 20)
  lose = true
  a.update((x) => ({ ...x, profile: 'c' }))
  a.update((x) => ({ ...x, profile: 'd' }))
  await waitFor(() => a.snapshot().status === 'offline')
  a.retry()
  await waitFor(() => a.snapshot().status === 'saved')
  b.retry()
  await waitFor(() => b.snapshot().data.profile === 'd')
  assert.equal(a.dirty(), false)
  assert.equal(b.dirty(), false)
})

const upgraded = (s) => ({
  ...s,
  version: 4,
  challenges: { attempts: [], activities: [], misses: [] },
})

async function client(id) {
  const { scope } = await (await make('GET', id)).json()
  const headers = {
    'x-summit-scope': scope,
    'x-summit': '1',
    'x-summit-reader': '4',
    'content-type': 'application/json',
  }
  return {
    headers,
    scope,
    put: (version, data, extra = {}) =>
      make('PUT', id, { ...headers, ...extra }, JSON.stringify({ version, data })).then((r) => r.status),
    get: (extra = {}) => make('GET', id, { ...headers, ...extra }),
  }
}

test('opt-in upgrade preserves exact old bytes, fences stale tabs and keeps recovery scoped', async (t) => {
  t.after(() => {
    delete env.SUMMIT_V4_WRITE
  })
  const id = 'account-d'
  const c = await client(id)
  const legacy = { ...initial(), profile: 'Chloé' }
  const modern = upgraded(legacy)
  const recovery = { 'x-summit-recovery': '1' }
  const old = { 'x-summit-reader': '' }
  const original = JSON.stringify(legacy, null, 2)
  const row = () => db.prepare('select * from summit_records where owner=?').get(c.scope)
  assert.equal((await (await c.get()).json()).pilot, false)
  assert.equal(await c.put(0, modern), 403)
  assert.equal(await c.put(0, legacy, old), 200)
  db.prepare('update summit_records set payload=? where owner=?').run(original, c.scope)
  assert.equal(await c.put(1, modern), 403)
  assert.equal((await c.get(recovery)).status, 404)
  assert.equal(row().payload, original)
  env.SUMMIT_V4_WRITE = '1'
  assert.equal((await (await c.get()).json()).pilot, true)
  assert.equal(await c.put(1, modern, old), 426)
  assert.equal(await c.put(1, { ...modern, profile: 'é'.repeat(900000) }), 413)
  assert.equal(row().payload, original)
  assert.equal(await c.put(1, modern), 200)
  assert.equal(await c.put(1, modern), 200)
  assert.equal(await c.put(1, legacy, old), 426)
  assert.equal(await c.put(2, legacy, old), 426)
  assert.equal(await c.put(2, legacy), 426)
  assert.equal((await c.get(old)).status, 426)
  assert.equal((await c.get({ ...old, 'x-summit-version': '2' })).status, 426)
  assert.equal((await c.get({ 'x-summit-version': '2' })).status, 204)
  assert.equal((await make('GET', id, recovery)).status, 403)
  assert.equal((await make('GET', 'account-e', { ...c.headers, ...recovery })).status, 401)
  assert.equal((await (await client('account-e')).get(recovery)).status, 404)
  assert.equal(row().version, 2)
  assert.throws(() => db.prepare('update summit_records set payload=? where owner=?').run(original, c.scope))
  delete env.SUMMIT_V4_WRITE
  assert.equal(await c.put(2, { ...modern, profile: 'changed' }), 200)
  assert.equal((await (await c.get()).json()).data.profile, 'changed')
  const response = await c.get(recovery)
  assert.equal(response.headers.get('cache-control'), 'private, no-store')
  const text = await response.text()
  assert.ok(text.includes(original))
  assert.deepEqual(JSON.parse(text), { format: 'summit-3', data: legacy, photos: {} })
})

test('a missing migration or failed archive operation cannot leave a promoted record', async (t) => {
  t.after(() => {
    delete env.SUMMIT_V4_WRITE
    db.exec(migration)
  })
  const c = await client('account-f')
  const legacy = initial()
  env.SUMMIT_V4_WRITE = '1'
  assert.equal(await c.put(0, legacy), 200)
  db.exec('DROP TRIGGER summit_archive_before_v4')
  assert.equal((await (await c.get()).json()).pilot, false)
  assert.equal(await c.put(1, upgraded(legacy)), 403)
  db.exec(migration)
  db.exec(
    "CREATE TRIGGER reject_archive BEFORE INSERT ON summit_archive BEGIN SELECT RAISE(ABORT,'failure'); END;",
  )
  try {
    await assert.rejects(c.put(1, upgraded(legacy)), /failure/)
  } finally {
    db.exec('DROP TRIGGER reject_archive')
  }
  const saved = await (await c.get()).json()
  assert.equal(saved.version, 1)
  assert.deepEqual(saved.data, legacy)
})

test('client preflights UTF-8 growth, negotiates v4 and downloads the scoped recovery copy', async (t) => {
  const prior = globalThis.fetch
  const id = 'account-g'
  let writes = 0
  t.after(() => {
    globalThis.fetch = prior
    delete env.SUMMIT_V4_WRITE
  })
  globalThis.fetch = (url, opts) => {
    if (opts.method === 'PUT') writes++
    return make(opts.method, id, opts.headers, opts.body)
  }
  const store = createStore(initial, validate)
  store.retry()
  await waitFor(() => store.snapshot().status === 'saved')
  const saved = store.snapshot().data
  assert.equal(store.snapshot().pilot, false)
  assert.equal(store.update(upgraded), false)
  env.SUMMIT_V4_WRITE = '1'
  store.retry()
  await waitFor(() => store.snapshot().pilot)
  const before = writes
  const journal = Object.fromEntries(
    Array.from({ length: 365 }, (_, i) => [
      new Date(Date.UTC(2027, 0, i + 1)).toISOString().slice(0, 10),
      { note: 'é'.repeat(3000), mood: 1 },
    ]),
  )
  assert.equal(
    store.update((x) => ({ ...upgraded(x), journal })),
    false,
  )
  assert.match(store.snapshot().error, /1.8 MB/)
  assert.equal(writes, before)
  assert.equal(store.snapshot().data, saved)
  assert.equal(store.dirty(), false)
  assert.equal(store.update(upgraded), true)
  await waitFor(() => store.snapshot().status === 'saved')
  const current = store.snapshot().data
  assert.equal(
    store.update((x) => ({ ...x, challenges: { ...x.challenges, retired: { unknown: '2027-01-01' } } })),
    false,
  )
  assert.equal(store.snapshot().data, current)
  assert.match(store.snapshot().error, /Unknown archived attempt/)
  const copy = JSON.parse(await store.recovery())
  assert.deepEqual(copy.data, saved)
  const fresh = createStore(initial, validate)
  fresh.retry()
  await waitFor(() => fresh.snapshot().status === 'saved')
  assert.equal(fresh.snapshot().data.version, 4)
  assert.deepEqual(fresh.snapshot().data, upgraded(saved))
})

test('migration waits for queued edits and stale v3 writes can be exported and reloaded', async (t) => {
  const prior = globalThis.fetch
  const id = 'account-h'
  t.after(() => {
    globalThis.fetch = prior
    delete env.SUMMIT_V4_WRITE
  })
  globalThis.fetch = (url, opts) => make(opts.method, id, opts.headers, opts.body)
  env.SUMMIT_V4_WRITE = '1'
  const a = createStore(initial, validate)
  const b = createStore(initial, validate)
  a.retry()
  await waitFor(() => a.snapshot().status === 'saved')
  a.update((x) => ({ ...x, profile: 'recent change' }))
  assert.equal(a.update(upgraded), false)
  await waitFor(() => a.snapshot().status === 'saved')
  b.retry()
  await waitFor(() => b.snapshot().status === 'saved')
  assert.equal(a.update(upgraded), true)
  await waitFor(() => a.snapshot().status === 'saved')
  assert.equal(JSON.parse(await a.recovery()).data.profile, 'recent change')
  b.update((x) => ({ ...x, profile: 'unsynced' }))
  await waitFor(() => b.snapshot().status === 'conflict')
  assert.equal(b.snapshot().data.profile, 'unsynced')
  assert.equal(b.dirty(), true)
  b.reload()
  await waitFor(() => b.snapshot().status === 'saved')
  assert.equal(b.dirty(), false)
  assert.deepEqual(a.snapshot().data, b.snapshot().data)
  assert.equal(
    b.update(() => initial()),
    false,
  )
})

test('pilot sync keeps the planner and notebook together and rejects stale or broken links', async (t) => {
  env.SUMMIT_V4_WRITE = '1'
  t.after(() => {
    delete env.SUMMIT_V4_WRITE
  })
  const c = await client('planner-owner')
  const day = '2027-01-03'
  const legacy = initial()
  assert.equal(await c.put(0, legacy), 200)
  const task = {
    id: 'first',
    title: 'Outline',
    priority: 'high',
    day,
    done: false,
    main: true,
    tag: 'work',
    subtasks: [],
  }
  const modern = {
    ...upgraded(legacy),
    journal: { [day]: { note: 'Made time', mood: 4, rating: 8 } },
    pages: [{ id: 'page1', title: 'Draft', body: 'Start here', revision: 1, updated: day }],
    planner: { tasks: [task], breaks: [], sessions: [{ id: 'session1', day, taskId: 'first', minutes: 25 }] },
    vision: {
      answers: { day: '', body: '', people: '', craft: '', next: 'First draft' },
      wishes: [],
      snapshots: [],
    },
  }
  assert.equal(await c.put(1, modern), 200)
  assert.equal(await c.put(1, upgraded(legacy)), 409)
  assert.equal(await c.put(2, { ...modern, planner: { ...modern.planner, tasks: [] } }), 400)
  assert.equal(await c.put(2, { ...modern, pages: [{ ...modern.pages[0], parent: 'orphan' }] }), 400)
  assert.equal(
    await c.put(2, {
      ...modern,
      planner: { ...modern.planner, breaks: [{ day, habitId: legacy.runs[0].id }] },
    }),
    400,
  )
  const result = await (await c.get()).json()
  assert.equal(result.version, 2)
  assert.deepEqual(result.data, JSON.parse(JSON.stringify(modern)))
})

test('pilot sync stores repeated milestones and rejects duplicate occurrences and numeric goal logs', async (t) => {
  env.SUMMIT_V4_WRITE = '1'
  t.after(() => {
    delete env.SUMMIT_V4_WRITE
  })
  const c = await client('series-owner')
  const legacy = initial()
  assert.equal(await c.put(0, legacy), 200)
  const goal = {
    id: 'book',
    title: 'Publish a book',
    kind: 'total',
    icon: 'book',
    start: '2027-01-01',
    weekdays: [1, 2, 3, 4, 5, 6, 0],
    unit: 'milestones',
    target: 1,
    step: 1,
    logs: {},
    milestoneGoal: true,
    archived: false,
  }
  const tasks = ['2027-01-01', '2027-01-08'].map((day, i) => ({
    id: 'chapter-' + i,
    day,
    title: 'Write a chapter',
    done: i === 0,
    priority: 'high',
    main: true,
    tag: 'writing',
    goalId: goal.id,
    subtasks: [],
    series: { id: 'chapters', cadence: 'weekly', date: day },
  }))
  const planner = { tasks, breaks: [], sessions: [] }
  const modern = { ...upgraded(legacy), habits: [goal], planner }
  assert.equal(await c.put(1, modern), 200)
  const duplicate = { ...tasks[1], series: tasks[0].series }
  assert.equal(await c.put(2, { ...modern, planner: { ...planner, tasks: [tasks[0], duplicate] } }), 400)
  assert.equal(await c.put(2, { ...modern, habits: [{ ...goal, logs: { [goal.start]: 1 } }] }), 400)
  const result = await (await c.get()).json()
  assert.equal(result.version, 2)
  assert.deepEqual(result.data, JSON.parse(JSON.stringify(modern)))
})
