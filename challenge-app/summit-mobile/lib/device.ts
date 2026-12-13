import { type State, validate, initial, items, record, localDay } from './model.ts'
import { addDays } from './dates.ts'
import type { SQLiteDatabase } from 'expo-sqlite'
type Db = Pick<SQLiteDatabase, 'execSync' | 'getFirstSync' | 'getAllSync' | 'runSync' | 'withTransactionSync'>
type Album = Record<string, string>
const photoPattern = /^data:image\/(jpeg|png|webp|gif);base64,[a-zA-Z0-9+/]+=*$/
export type Change = number | 'toggle' | 'plus' | 'minus'
export function changeTask(
  s: State,
  date: string,
  key: string,
  change: Change,
  rest = false,
  now = localDay(s.rollover),
) {
  const item = items(s, date).find((t) => t.key === key)
  if (!item || item.run?.archived || item.habit?.archived || date > now) return s
  if (rest && (!item.canRest || item.rest)) return s
  const n =
    typeof change === 'number'
      ? change
      : change === 'plus'
        ? item.value + item.step
        : change === 'minus'
          ? Math.max(0, item.value - item.step)
          : item.done
            ? 0
            : item.target
  return record(s, date, item, n, rest)
}
export const localDates = (s: State) =>
  [
    ...new Set([
      ...s.runs.flatMap((r) => Object.keys(r.days)),
      ...s.habits.flatMap((h) => Object.keys(h.logs)),
      ...Object.keys(s.journal),
    ]),
  ].sort()
export function csv(s: State) {
  const rows = [['Date', 'Source', 'Task', 'Amount', 'Unit', 'Target', 'Status']]
  for (const d of localDates(s)) {
    for (const x of items(s, d)) {
      rows.push([
        d,
        x.run
          ? (x.run.defId === 'hard75' ? '75 Hard' : '75 Soft') + (d < x.run.startDate ? ' practice' : '')
          : 'Personal',
        x.title,
        String(x.value),
        x.unit,
        String(x.target),
        x.rest ? 'Rest' : x.done ? 'Done' : 'Open',
      ])
    }
    for (const h of s.habits.filter(
      (h) => h.kind === 'total' && Object.prototype.hasOwnProperty.call(h.logs, d),
    )) {
      rows.push([d, 'Goal', h.title, String(h.logs[d]), h.unit, String(h.target), 'Manual entry'])
    }
  }
  const quote = (x: string) => '"' + (/^\s*[=+@-]/.test(x) ? "'" : '') + x.replaceAll('"', '""') + '"'
  return rows.map((row) => row.map(quote).join(',')).join('\r\n')
}
function checkPhotos(s: State, photos: Album) {
  for (const [id, value] of Object.entries(photos)) {
    const d = id.slice(-10)
    if (
      !/^[\w-]+:\d{4}-\d\d-\d\d$/.test(id) ||
      addDays(d, 0) !== d ||
      !s.runs.some((r) => id === r.id + ':' + d && r.defId === 'hard75') ||
      !photoPattern.test(value) ||
      value.length > 8000000
    )
      throw Error('Invalid photo or date')
  }
}
export function connect(db: Db) {
  db.execSync(
    'PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS values_local (name TEXT PRIMARY KEY, value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS pictures (id TEXT PRIMARY KEY, content TEXT NOT NULL);',
  )
  const get = (key: string) =>
    db.getFirstSync<{ value: string }>('SELECT value FROM values_local WHERE name=?', key)?.value
  const set = (key: string, val: string) =>
    db.runSync('INSERT OR REPLACE INTO values_local(name,value) VALUES(?,?)', key, val)
  const load = () => {
    const serialized = get('state')
    if (serialized !== undefined) return validate(JSON.parse(serialized))
    const data = initial()
    set('state', JSON.stringify(data))
    return data
  }
  function photos() {
    const index: Album = {}
    for (const row of db.getAllSync<{ id: string }>('SELECT id FROM pictures')) {
      // The gallery only loads the photos that it displays.
      Object.defineProperty(index, row.id, {
        enumerable: true,
        get: () =>
          db.getFirstSync<{ content: string }>('SELECT content FROM pictures WHERE id=?', row.id)?.content,
      })
    }
    return index
  }
  function save(s: State) {
    const data = validate(s)
    set('state', JSON.stringify(data))
    return data
  }
  function restore(s: State, album: Album = {}) {
    const data = validate(s)
    checkPhotos(data, album)
    db.withTransactionSync(() => {
      db.execSync(
        'DROP TABLE IF EXISTS prior_pictures; CREATE TABLE prior_pictures AS SELECT * FROM pictures;',
      )
      set('prior', get('state')!)
      set('state', JSON.stringify(data))
      // Keep same-run images on a records-only restore. Foreign pictures belong only in the undo snapshot.
      const validIds = new Set(data.runs.filter((r) => r.defId === 'hard75').map((r) => r.id))
      for (const { id } of db.getAllSync<{ id: string }>('SELECT id FROM pictures')) {
        if (!validIds.has(id.slice(0, -11))) db.runSync('DELETE FROM pictures WHERE id=?', id)
      }
      for (const [key, img] of Object.entries(album))
        db.runSync('INSERT OR REPLACE INTO pictures(id,content) VALUES(?,?)', key, img)
    })
    return data
  }
  function undo() {
    const prior = get('prior')
    if (!prior) throw Error('No saved restore point')
    const s = validate(JSON.parse(prior))
    db.withTransactionSync(() => {
      db.execSync(
        "DELETE FROM pictures; INSERT INTO pictures SELECT * FROM prior_pictures; DROP TABLE prior_pictures; DELETE FROM values_local WHERE name='prior';",
      )
      set('state', prior)
    })
    return s
  }
  function savePhoto(s: State, id: string, value: string | null, check = false) {
    const d = id.slice(-10),
      k = id.slice(0, -11) + ':photo'
    if (value !== null) checkPhotos(s, { [id]: value })
    const next = check ? changeTask(s, d, k, 1) : s
    if (check && next === s) throw Error('This date is not open for photos')
    db.withTransactionSync(() => {
      if (value === null) db.runSync('DELETE FROM pictures WHERE id=?', id)
      else db.runSync('INSERT OR REPLACE INTO pictures(id,content) VALUES(?,?)', id, value)
      save(next)
    })
    return next
  }
  return { load, save, restore, undo, savePhoto, photos, set, get }
}
