import { useRef, useState } from 'react'
import { uid, type State } from '../model.ts'
import { type Page, visiblePages } from './notebook.ts'
import { writePage, removePage } from './planning.ts'
type Update = (fn: (s: State) => State) => boolean
export function useNotebook(s: State, update: Update, now: string) {
  const pages = s.pages ?? []
  const [q, search] = useState('')
  const [error, fail] = useState('')
  const [draft, render] = useState<Page>()
  const live = useRef<Page | undefined>(undefined)
  function select(p?: Page) {
    live.current = p
    render(p)
    fail('')
  }
  function start(parent?: string) {
    search('')
    select({ id: uid(), title: '', body: '', parent, updated: now, revision: 0 })
  }
  function edit(fields: Partial<Pick<Page, 'title' | 'body'>>) {
    if (!live.current) return
    const next = { ...live.current, ...fields }
    select(next)
    if (!next.revision && !next.title.trim() && !next.body.trim()) return
    try {
      if (update((state) => writePage(state, next, now))) {
        select({ ...next, revision: next.revision + 1, updated: now })
        return
      }
    } catch {}
    fail('This edit hasn’t saved. Copy the text before closing. Check storage and sync, then retry.')
  }
  function remove() {
    if (!draft) return
    try {
      if (update((state) => removePage(state, draft))) {
        select()
        return
      }
    } catch {}
    fail('Couldn’t delete the page. Check for subpages or changes on another device.')
  }
  const parent = pages.find((p) => p.id === draft?.parent)
  const children = pages.filter((p) => draft && p.parent === draft.id)
  return {
    q,
    search,
    error,
    draft,
    select,
    start,
    edit,
    remove,
    parent,
    children,
    results: visiblePages(pages, q),
  }
}
