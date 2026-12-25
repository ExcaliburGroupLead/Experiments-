import { backup, validate, type State } from '../model.ts'
import { emptyBook, type Book } from './activity.ts'
export type V4 = State & { version: 4; challenges: Book }
export type ArchiveV4 = { format: 'summit-4'; data: V4; photos: Record<string, string> }

// Keep the original run IDs, photo keys and linked totals intact. Starting the
// first plan or explicitly saving a new feature opts a test account into v4.
export function promote(s: State): V4 {
  return { ...s, version: 4, challenges: s.challenges ?? emptyBook() }
}
export function readArchive(text: string, _zone: string): ArchiveV4 {
  const { data, photos } = backup(text)
  return { format: 'summit-4', data: promote(data), photos }
}
export function encodeArchive(a: ArchiveV4): string {
  if (a.format !== 'summit-4' || a.data.version !== 4) throw Error('Expected a Summit 4 archive.')
  const text = JSON.stringify({ ...a, data: validate(a.data) })
  backup(text)
  return text
}
export const fitsWeb = (text: string) => new TextEncoder().encode(text).byteLength <= 1_800_000
