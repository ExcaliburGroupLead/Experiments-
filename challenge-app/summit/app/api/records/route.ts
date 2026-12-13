import { env } from 'cloudflare:workers'
import { validate } from '../../../lib/model'

declare global {
  namespace Cloudflare {
    interface Env {
      DB: D1Database
    }
  }
}

export const dynamic = 'force-dynamic'
const limit = 1_800_000
const headers = { 'Cache-Control': 'private, no-store' }
const reply = (status: number, value: unknown = {}) => Response.json(value, { status, headers })

// Dispatch provides the site-scoped owner ID. An account change in a second tab
// must never cause a pending local edit to be attributed to the new owner.
async function identity(req: Request) {
  const id =
    req.headers.get('oai-authenticated-user-id') ||
    ((import.meta as ImportMeta & { env: { DEV: boolean } }).env.DEV ? 'local-preview' : '')
  if (!id) return null
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id))
  const scope = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  const prior = req.headers.get('x-summit-scope')
  if (prior !== scope && (prior !== null || req.method !== 'GET')) return null
  return scope
}

function displayName(headers: Headers) {
  let raw = headers.get('oai-authenticated-user-full-name') || ''
  if (headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8') {
    try {
      raw = decodeURIComponent(raw)
    } catch {
      return ''
    }
  }
  const words = raw.trim().split(/\s+/)
  const last = words[words.length - 1]
  return words[0].slice(0, 40) + (words.length > 1 ? ' ' + Array.from(last)[0] : '')
}

export async function GET(req: Request) {
  const scope = await identity(req)
  if (!scope) return reply(401)
  const known = Number(req.headers.get('x-summit-version') || '-1')
  const row = await env.DB.prepare(
    'SELECT version, CASE WHEN version = ? THEN NULL ELSE payload END AS payload FROM summit_records WHERE owner = ?',
  )
    .bind(Number.isSafeInteger(known) ? known : -1, scope)
    .first<{ version: number; payload: string | null }>()
  if (row && row.payload === null) return new Response(null, { status: 204, headers })
  return reply(200, {
    name: displayName(req.headers),
    scope,
    version: row?.version ?? 0,
    data: row?.payload ? JSON.parse(row.payload) : null,
  })
}

async function readBody(req: Request): Promise<unknown> {
  const reader = req.body?.getReader()
  if (!reader) throw new Error('Missing body')
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let length = 0,
    text = ''
  for (;;) {
    const next = await reader.read()
    if (next.done) break
    length += next.value.byteLength
    if (length > limit) {
      void reader.cancel()
      throw new RangeError('Size limit')
    }
    text += decoder.decode(next.value, { stream: true })
  }
  return JSON.parse(text + decoder.decode())
}

export async function PUT(req: Request) {
  // No CORS. Custom headers force a preflight on cross-origin requests.
  const site = req.headers.get('sec-fetch-site')
  if (
    (site && site !== 'same-origin') ||
    req.headers.get('x-summit') !== '1' ||
    req.headers.get('content-type')?.split(';')[0] !== 'application/json'
  )
    return reply(403)
  const scope = await identity(req)
  if (!scope) return reply(401)
  if (Number(req.headers.get('content-length')) > limit) return reply(413)
  let body: unknown
  try {
    body = await readBody(req)
  } catch (e) {
    return reply(e instanceof RangeError ? 413 : 400)
  }
  if (!body || typeof body !== 'object') return reply(400)
  const { version, data } = body as { version: number; data: unknown }
  if (
    !Number.isSafeInteger(version) ||
    version < 0 ||
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data)
  )
    return reply(400)
  let payload: string
  try {
    payload = JSON.stringify(validate(data))
  } catch {
    return reply(400)
  }
  if (/data:image\/[^;,]+;base64,/i.test(payload)) return reply(400)

  // Compare and swap in one SQL statement. A stale client cannot replace edits.
  const result =
    version === 0
      ? await env.DB.prepare(
          'INSERT INTO summit_records(owner, version, payload) VALUES (?, 1, ?) ON CONFLICT(owner) DO NOTHING',
        )
          .bind(scope, payload)
          .run()
      : await env.DB.prepare(
          'UPDATE summit_records SET version = version + 1, payload = ? WHERE owner = ? AND version = ?',
        )
          .bind(payload, scope, version)
          .run()
  if (!result.meta.changes) {
    // A connection can fail after commit. Replaying those exact bytes is safe.
    const repeated = await env.DB.prepare(
      'SELECT 1 FROM summit_records WHERE owner = ? AND version = ? AND payload = ?',
    )
      .bind(scope, version + 1, payload)
      .first()
    if (!repeated) return reply(409)
  }
  return reply(200, { version: version + 1 })
}
