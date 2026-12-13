'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'

type Status = 'loading' | 'saved' | 'saving' | 'offline' | 'conflict'
type Snapshot<T> = { account?: string; data: T | null; name: string; status: Status; error: string }
const conflict = 'Another device saved changes first. Export your edits before loading the cloud copy.'

// Writes are serialized. While one request is in flight, the UI can continue
// accumulating edits. A network failure retains the exact request for replay.
function createStore<T>(initial: () => T, validate: (input: unknown) => T) {
  const listeners = new Set<() => void>()
  let current: Snapshot<T> = { data: null, name: '', status: 'loading', error: '' }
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

  async function request(body?: string, full = false) {
    const abort = new AbortController()
    const timer = setTimeout(() => abort.abort(), 20_000)
    try {
      const response = await fetch('/api/records', {
        method: body ? 'PUT' : 'GET',
        headers: {
          'x-summit': '1',
          'x-summit-version': String(full ? -1 : version),
          ...(scope ? { 'x-summit-scope': scope } : {}),
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        cache: 'no-store',
        credentials: 'same-origin',
        signal: abort.signal,
        body,
      })
      if (response.status === 204 || response.status === 409)
        return { status: response.status, json: null }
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
    const { status, json } = await request(undefined, full)
    if (status === 204 && version > 0) {
      if (!dirty()) publish({ status: 'saved' })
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
    publish({ account: scope, name: json.name || '', data, status: dirty() ? 'saving' : 'saved' })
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
    update(fn: (value: T) => T) {
      if (current.data === null) return
      const data = fn(current.data)
      if (data === current.data) return
      revision++
      if (current.status === 'conflict') publish({ data, error: conflict })
      else {
        publish({ data, status: 'saving' })
        void sync()
      }
    },
    retry: () => {
      void sync()
    },
    reload: () => {
      void sync(true)
    },
  }
}

export function useSync<T>(initial: () => T, validate: (input: unknown) => T) {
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
  return { ...snapshot, update: store.update, retry: store.retry, reload: store.reload }
}
