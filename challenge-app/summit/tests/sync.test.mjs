import { DatabaseSync } from 'node:sqlite'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initial, validate } from '../lib/model.ts'

const fileUrl = (path) => new URL('../' + path, import.meta.url)

const db = new DatabaseSync(':memory:')
db.exec(await readFile(fileUrl('drizzle/0000_records.sql'), 'utf8'))
const env = {
  DB: {
    prepare(sql) {
      const stmt = db.prepare(sql)
      return {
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
  const body = JSON.stringify({ version, data: { ...fresh, extra: 'discard' } })
  const put = (h, b = body, id = owner) => make('PUT', id, h, b).then((x) => x.status)
  assert.equal(await put(headers, body, 'account-b'), 401)
  assert.equal(await put({ ...headers, 'sec-fetch-site': 'cross-site' }), 403)
  assert.equal(await put({ ...headers, 'x-summit': '' }), 403)
  assert.equal(await put(headers, '{'), 400)
  assert.equal(await put(headers, 'x'.repeat(1810000)), 413)
  assert.equal(await put(headers, '{"version":0,"data":{}}'), 400)
  assert.equal(await put(headers), 200)
  assert.equal(await put(headers), 200)
  assert.equal(
    await put(headers, JSON.stringify({ version, data: { ...fresh, profile: 'other' } })),
    409,
  )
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
