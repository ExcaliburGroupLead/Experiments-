import { plannerCsv } from './core/planning.ts'
import { challengeCsv } from './core/tracker.ts'
import { type State, validate, initial, historyItems, items, record, localDay } from './model.ts'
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
      ...(s.challenges?.activities.map((e) => e.day) ?? []),
      ...(s.challenges?.misses.map((e) => e.day) ?? []),
    ]),
  ].sort()
// Keep the album open so exports can stream one photo at a time.
export const backupPrefix = (s: State) =>
  '{"format":"summit-' + s.version + '","data":' + JSON.stringify(s) + ',"photos":{'

export function restoreSummary(s: State, photos: number, pilot: boolean) {
  if (s.version === 4 && !pilot) return null
  const custom = s.challenges?.attempts.length ?? 0
  const attempts = s.runs.length + custom
  const entries = Object.keys(s.journal).length
  return [
    attempts +
      ' challenge attempt' +
      (attempts === 1 ? '' : 's') +
      (custom ? ' (' + custom + ' custom)' : ''),
    s.habits.length + (s.habits.length === 1 ? ' goal or habit' : ' goals and habits'),
    ...(s.planner ? [s.planner.tasks.length + ' tasks', s.planner.sessions.length + ' focus sessions'] : []),
    ...(s.pages ? [s.pages.length + ' notebook pages'] : []),
    ...(s.vision
      ? [s.vision.wishes.length + ' wishes', s.vision.snapshots.length + ' vision snapshots']
      : []),
    entries + (entries === 1 ? ' journal entry' : ' journal entries'),
    photos + (photos === 1 ? ' photo' : ' photos'),
  ].join(' · ')
}

export function csv(s: State) {
  const rows: string[][] = []
  for (const d of localDates(s)) {
    for (const x of historyItems(s, d)) {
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
  for (const row of challengeCsv(s)) rows.push(row)
  rows.push(...plannerCsv(s))
  if (s.challenges) rows.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  rows.unshift(['Date', 'Source', 'Task', 'Amount', 'Unit', 'Target', 'Status'])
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
  // Enter via an existing transaction. A migration and any associated picture
  // writes must succeed together, without consuming the user's last import undo.
  function writeState(data: State, mode: 'save' | 'restore') {
    const previous = get('state')
    if (previous !== undefined) {
      const { version } = JSON.parse(previous)
      if (version !== 3 && version !== 4) throw Error('Unsupported saved version')
      if (version === 4 && data.version === 3 && mode === 'save')
        throw Error('An older record cannot overwrite your custom challenges')
      if (version === 3 && data.version === 4) set('before-v4', previous)
      if (mode === 'restore') set('prior', previous)
    } else if (mode === 'restore') throw Error('Load this device before importing')
    set('state', JSON.stringify(data))
  }
  function save(s: State) {
    const data = validate(s)
    db.withTransactionSync(() => writeState(data, 'save'))
    return data
  }
  const hasRecovery = () =>
    !!db.getFirstSync<{ name: string }>('SELECT name FROM values_local WHERE name=?', 'before-v4')
  function recoveryBackup() {
    const original = get('before-v4')
    if (!original) throw Error('No saved pre-upgrade copy')
    // Keep original bytes intact. Pictures remain in the separate device gallery.
    return '{"format":"summit-3","data":' + original + ',"photos":{}}'
  }
  function restore(s: State, album: Album = {}) {
    const data = validate(s)
    checkPhotos(data, album)
    db.withTransactionSync(() => {
      db.execSync(
        'DROP TABLE IF EXISTS prior_pictures; CREATE TABLE prior_pictures AS SELECT * FROM pictures;',
      )
      writeState(data, 'restore')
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
    const data = validate(next)
    db.withTransactionSync(() => {
      if (value === null) db.runSync('DELETE FROM pictures WHERE id=?', id)
      else db.runSync('INSERT OR REPLACE INTO pictures(id,content) VALUES(?,?)', id, value)
      writeState(data, 'save')
    })
    return data
  }
  return { load, save, restore, undo, savePhoto, photos, set, get, hasRecovery, recoveryBackup }
}
