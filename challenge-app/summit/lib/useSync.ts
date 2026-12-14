'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'

type Status = 'loading' | 'saved' | 'saving' | 'offline' | 'conflict'
type Snapshot<T> = {
  pilot: boolean
  account?: string
  data: T | null
  name: string
  status: Status
  error: string
}
const conflict = 'Another device saved changes first. Export your edits before loading the cloud copy.'

// Writes are serialized. While one request is in flight, the UI can continue
// accumulating edits. A network failure retains the exact request for replay.
function createStore<T extends { version: number }>(initial: () => T, validate: (input: unknown) => T) {
  const listeners = new Set<() => void>()
  let current: Snapshot<T> = { pilot: false, data: null, name: '', status: 'loading', error: '' }
  let running = false,
    scope = '',
    version = -1,
    revision = 0,
    saved = 0
  let pending: { revision: number; body: string } | undefined
  const dirty = () => revision !== saved

  function publish(change: Partial<Snapshot<T>>) {
    current = { ...current, error: '', ...change }
    listeners.forEach((listener) => listener())
  }

  const readerHeaders = {
    'x-summit': '1',
    'x-summit-reader': '4',
  }

  async function recovery() {
    if (!scope) throw new Error('Sign in to export a recovery copy.')
    const response = await fetch('/api/records', {
      method: 'GET',
      headers: { ...readerHeaders, 'x-summit-scope': scope, 'x-summit-recovery': '1' },
      cache: 'no-store',
      credentials: 'same-origin',
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    })
    if (response.status === 404) throw new Error('No earlier copy exists for this account.')
    if (!response.ok || !response.headers.get('content-type')?.startsWith('application/json'))
      throw new Error('Could not download your recovery copy. Check your sign-in and retry.')
    return response.text()
  }

  async function request(body?: string, full = false) {
    const abort = new AbortController()
    const timer = setTimeout(() => abort.abort(), 20_000)
    try {
      const response = await fetch('/api/records', {
        method: body ? 'PUT' : 'GET',
        headers: {
          ...readerHeaders,
          'x-summit-version': String(full ? -1 : version),
          ...(scope ? { 'x-summit-scope': scope } : {}),
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        cache: 'no-store',
        credentials: 'same-origin',
        signal: abort.signal,
        body,
      })
      if (
        response.status === 204 ||
        response.status === 409 ||
        (body && (response.status === 403 || response.status === 426))
      )
        return { status: response.status, json: null, pilot: response.headers.get('x-summit-pilot') === '1' }
      if (response.status === 426)
        throw new Error('Update Summit to read your latest records. Back up local edits before reloading.')
      if (response.status === 403)
        throw new Error(
          'The server did not accept this update. Export local edits and check the pilot setting.',
        )
      if (response.status === 401 || response.redirected)
        throw new Error('Sign in again to sync your tracker.')
      if (response.status === 413 || response.status === 400) {
        pending = undefined
        throw new Error(
          response.status === 413
            ? 'Your records exceed the 1.8 MB sync limit. Export a backup.'
            : 'The cloud rejected this update. Export a backup before reloading.',
        )
      }
      if (!response.ok) throw new Error('Sync unavailable. Keep this tab open and retry.')
      return {
        status: response.status,
        json: (await response.json()) as {
          pilot?: boolean
          scope?: string
          version: number
          data?: unknown
          name?: string
        },
      }
    } finally {
      clearTimeout(timer)
    }
  }

  async function read(full = false) {
    const start = revision
    const { status, json, pilot } = await request(undefined, full)
    if (status === 204 && version > 0) {
      if (!dirty()) publish({ status: 'saved', pilot })
      return
    }
    if (
      !json ||
      !json.scope ||
      (scope && scope !== json.scope) ||
      !Number.isSafeInteger(json.version) ||
      json.version < 0 ||
      json.version < version
    ) {
      throw new Error('Could not verify the cloud copy. Please retry.')
    }
    if (revision !== start) {
      publish({ status: 'conflict', error: conflict })
      return
    }
    let data: T
    try {
      data = json.version === 0 ? initial() : validate(json.data)
    } catch {
      throw new Error('The cloud copy failed validation. Your records have not been changed.')
    }
    scope = json.scope
    version = json.version
    saved = revision
    pending = undefined
    if (!version) revision++
    publish({
      pilot: json.pilot === true,
      account: scope,
      name: json.name || '',
      data,
      status: dirty() ? 'saving' : 'saved',
    })
  }

  async function sync(discard = false) {
    if (running || (!discard && current.status === 'conflict')) return
    running = true
    try {
      if (discard || !dirty()) await read(discard)
      while (dirty() && current.status !== 'conflict') {
        if (current.status !== 'saving') publish({ status: 'saving' })
        if (!pending) pending = { revision, body: JSON.stringify({ version, data: current.data }) }
        const { status, json } = await request(pending.body)
        if (status === 426 || status === 403) {
          publish({
            status: 'conflict',
            error:
              status === 426
                ? 'Another device upgraded your challenges. Export your edits before loading the latest copy.'
                : 'The server did not accept the update. Export your edits before loading the cloud copy.',
          })
          break
        }
        if (status === 409) {
          // Two tabs may both initialize an empty account before any user input.
          if (version === 0 && revision === 1) await read()
          else publish({ status: 'conflict', error: conflict })
          break
        }
        if (json?.version !== version + 1) throw new Error('Save not confirmed. Please retry.')
        version = json.version
        saved = pending.revision
        pending = undefined
        if (!dirty()) publish({ status: 'saved' })
      }
    } catch (error) {
      // On a failed conflict reload, keep both the local edits and the choice.
      const message =
        error instanceof Error && error.constructor === Error
          ? error.message
          : 'Sync unavailable. Keep this tab open and retry.'
      publish({ status: current.status === 'conflict' ? 'conflict' : 'offline', error: message })
    } finally {
      running = false
    }
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    snapshot: () => current,
    dirty,
    recovery,
    update(fn: (value: T) => T) {
      if (current.data === null) return false
      const data = fn(current.data)
      if (data === current.data || data.version < current.data.version) return false
      if (data.version === 4) {
        // The archived row must include all edits made before this upgrade.
        if (current.data.version === 3 && (!current.pilot || current.status !== 'saved' || dirty()))
          return false
        // Reject invalid links and oversize edits before replacing the local
        // state or queue. Keep object identity for open editors on success.
        try {
          validate(data)
          const next = JSON.stringify({ version: version + (pending ? 1 : 0), data })
          if (new TextEncoder().encode(next).byteLength > 1_800_000)
            throw new Error('The edit exceeds the 1.8 MB sync limit. Export a backup.')
        } catch (e) {
          if (current.status === 'saved')
            publish({
              error:
                e instanceof Error && e.constructor === Error
                  ? e.message
                  : 'This edit could not be saved. Check the challenge details and linked goals.',
            })
          return false
        }
      }
      revision++
      if (current.status === 'conflict') publish({ data, error: conflict })
      else {
        publish({ data, status: 'saving' })
        void sync()
      }
      return true
    },
    retry: () => {
      void sync()
    },
    reload: () => {
      void sync(true)
    },
  }
}

export function useSync<T extends { version: number }>(initial: () => T, validate: (input: unknown) => T) {
  const [store] = useState(() => createStore(initial, validate))
  const snapshot = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot)
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) store.retry()
    }
    const guard = (event: BeforeUnloadEvent) => {
      if (store.dirty()) {
        event.preventDefault()
        event.returnValue = true
      }
    }
    store.retry()
    const interval = window.setInterval(refresh, 30_000)
    window.addEventListener('online', refresh)
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', refresh)
    window.addEventListener('beforeunload', guard)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('online', refresh)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', refresh)
      window.removeEventListener('beforeunload', guard)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [store])
  return {
    ...snapshot,
    recovery: store.recovery,
    update: store.update,
    retry: store.retry,
    reload: store.reload,
  }
}
