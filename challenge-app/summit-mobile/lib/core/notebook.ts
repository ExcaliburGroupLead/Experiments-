import { z } from 'zod'
import { addDays } from '../dates.ts'
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/)
const date = z
  .string()
  .regex(/^\d{4}-\d\d-\d\d$/)
  .refine((k) => k >= '1900-01-01' && k <= '2199-12-31' && addDays(k, 0) === k)
const page = z
  .object({
    id,
    parent: id.optional(),
    title: z.string().max(100),
    body: z.string().max(12000),
    updated: date,
    revision: z.number().int().positive().safe(),
  })
  .strict()
export type Page = z.infer<typeof page>
export const notebookSchema = z.array(page).superRefine((pages, ctx) => {
  const ids = new Set(pages.map((p) => p.id))
  if (ids.size !== pages.length)
    ctx.addIssue({ code: 'custom', message: 'Two pages share an ID in this backup.' })
  const roots = new Set(pages.filter((p) => !p.parent).map((p) => p.id))
  if (pages.some((p) => p.parent && !roots.has(p.parent)))
    ctx.addIssue({ code: 'custom', message: 'A note is missing its parent page.' })
})
export function updatePage(pages: Page[], draft: Page, now: string): Page[] {
  const current = pages.find((p) => p.id === draft.id)
  if ((current?.revision ?? 0) !== draft.revision)
    throw Error('This page changed elsewhere. Reopen it before editing.')
  return notebookSchema.parse([
    { ...draft, updated: now, revision: draft.revision + 1 },
    ...pages.filter((p) => p.id !== draft.id),
  ])
}
export function deletePage(pages: Page[], entry: Page): Page[] {
  if (pages.some((p) => p.parent === entry.id)) throw Error('Remove the child pages first.')
  if (!pages.some((p) => p.id === entry.id && p.revision === entry.revision))
    throw Error('The page has changed.')
  return pages.filter((p) => p.id !== entry.id)
}
export function pageName(p: Page) {
  return p.title.trim() || p.body.trim().split('\n')[0].slice(0, 45) || 'Untitled page'
}
export function visiblePages(pages: Page[], q: string) {
  const term = q.trim().toLowerCase()
  const matches = (p: Page) => !term || (p.title + ' ' + p.body).toLowerCase().includes(term)
  const byParent = new Map<string, Page[]>()
  for (const p of pages)
    if (p.parent && matches(p)) byParent.set(p.parent, [...(byParent.get(p.parent) ?? []), p])
  return pages
    .filter((p) => !p.parent && (matches(p) || byParent.has(p.id)))
    .flatMap((p) => [p, ...(byParent.get(p.id) ?? [])])
}
