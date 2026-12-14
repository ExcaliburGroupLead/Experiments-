import { env } from 'cloudflare:workers'
import { validate } from '../../../lib/model'

declare global {
  namespace Cloudflare {
    interface Env {
      DB: D1Database
      SUMMIT_V4_WRITE?: string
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

// The revision is the optimistic lock. The reader version is separate and
// describes the data format the client understands, even on conditional reads.
const supportsV4 = (req: Request) => req.headers.get('x-summit-reader') === '4'
const upgrade = () => reply(426, { error: 'Update Summit to read this challenge format.' })
const migration = `SELECT 1 FROM sqlite_master WHERE type = 'trigger' AND name = 'summit_archive_before_v4'`
const archiveInstalled = async () => !!(await env.DB.prepare(migration).first())
const promotionEnabled = async () => env.SUMMIT_V4_WRITE === '1' && (await archiveInstalled())

export async function GET(req: Request) {
  const scope = await identity(req)
  if (!scope) return reply(401)
  if (req.headers.has('x-summit-recovery')) {
    if (
      req.headers.get('x-summit-scope') !== scope ||
      req.headers.get('x-summit') !== '1' ||
      req.headers.get('x-summit-recovery') !== '1'
    )
      return reply(403)
    if (!supportsV4(req)) return upgrade()
    if (!(await archiveInstalled())) return reply(404)
    const copy = await env.DB.prepare('SELECT payload FROM summit_archive WHERE owner = ?')
      .bind(scope)
      .first<{ payload: string }>()
    if (!copy) return reply(404)
    return new Response(`{"format":"summit-3","data":${copy.payload},"photos":{}}`, {
      headers: {
        ...headers,
        'content-type': 'application/json',
        'content-disposition': 'attachment; filename="Summit-recovery.json"',
      },
    })
  }
  const known = Number(req.headers.get('x-summit-version') || '-1')
  const row = await env.DB.prepare(
    `SELECT version, json_extract(payload, '$.version') AS format,
            CASE WHEN version = ? THEN NULL ELSE payload END AS payload
       FROM summit_records WHERE owner = ?`,
  )
    .bind(Number.isSafeInteger(known) ? known : -1, scope)
    .first<{ version: number; format: number; payload: string | null }>()
  if (row && row.format !== 3 && (row.format !== 4 || !supportsV4(req))) return upgrade()
  const pilot = await promotionEnabled()
  if (row && row.payload === null)
    return new Response(null, {
      status: 204,
      headers: { ...headers, 'x-summit-pilot': pilot ? '1' : '0' },
    })
  return reply(200, {
    name: displayName(req.headers),
    scope,
    pilot,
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
  let format: number
  try {
    const parsed = validate(data)
    format = parsed.version
    payload = JSON.stringify(parsed)
  } catch {
    return reply(400)
  }
  // Canonical numeric values can occupy more bytes than the input (e.g. 1e10).
  const bytes = new TextEncoder().encode(`{"version":${version},"data":${payload}}`).byteLength
  if (bytes > limit) return reply(413)
  if (/data:image\/[^;,]+;base64,/i.test(payload)) return reply(400)

  if (format === 4 && !supportsV4(req)) return upgrade()
  const enabled = format === 4 && (await promotionEnabled())
  // Format and revision are checked in the same write. Disabling the pilot
  // blocks new promotions without locking already upgraded owners out.
  const result =
    version === 0
      ? await env.DB.prepare(
          `INSERT INTO summit_records(owner, version, payload)
             SELECT ?, 1, ? WHERE ? = 1 ON CONFLICT(owner) DO NOTHING`,
        )
          .bind(scope, payload, format === 3 || enabled ? 1 : 0)
          .run()
      : await env.DB.prepare(
          `UPDATE summit_records SET version = version + 1, payload = ?
            WHERE owner = ? AND version = ?
            AND (json_extract(payload, '$.version') = ?
                 OR (? = 1 AND json_extract(payload, '$.version') = 3 AND EXISTS (${migration})))`,
        )
          .bind(payload, scope, version, format, enabled ? 1 : 0)
          .run()
  if (!result.meta.changes) {
    // A connection can fail after commit. Replaying those exact bytes is safe.
    const row = await env.DB.prepare(
      `SELECT json_extract(payload, '$.version') AS format,
              (version = ? AND payload = ?) AS repeated
         FROM summit_records WHERE owner = ?`,
    )
      .bind(version + 1, payload, scope)
      .first<{ format: number; repeated: number }>()
    if (row && row.format > format) return upgrade()
    if (row?.format !== 4 && format === 4 && !enabled) return reply(403)
    if (!row?.repeated) return reply(409)
  }
  return reply(200, { version: version + 1 })
}
