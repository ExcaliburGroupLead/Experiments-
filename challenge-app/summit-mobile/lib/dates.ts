// Local-timezone date keys ('YYYY-MM-DD'). Ported from the v1 app — the
// Date(y, m-1, d + n) constructor-overflow and Math.round day-diff tricks
// are deliberate: they absorb DST hour shifts.

export function toDateKey(d: Date): string {
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  )
}

export function todayKey(): string {
  return toDateKey(new Date())
}

function parseKey(key: string): [number, number, number] {
  const [y, m, d] = key.split('-').map(Number)
  return [y, m, d]
}

export function addDays(key: string, delta: number): string {
  const [y, m, d] = parseKey(key)
  return toDateKey(new Date(y, m - 1, d + delta))
}

export function keyForDayNum(startDate: string, n: number): string {
  return addDays(startDate, n - 1)
}

/** 1-based day number of `onDate` within a challenge starting `startDate`. */
export function dayNumFor(startDate: string, onDate: string): number {
  const [sy, sm, sd] = parseKey(startDate)
  const [oy, om, od] = parseKey(onDate)
  const start = new Date(sy, sm - 1, sd)
  const on = new Date(oy, om - 1, od)
  return Math.round((on.getTime() - start.getTime()) / 86400000) + 1
}

/** Monday of the Mon–Sun local calendar week containing `key`. */
export function mondayOf(key: string): string {
  const [y, m, d] = parseKey(key)
  const dt = new Date(y, m - 1, d)
  return addDays(key, -((dt.getDay() + 6) % 7))
}

export function prettyDate(key: string, opts?: Intl.DateTimeFormatOptions): string {
  const [y, m, d] = parseKey(key)
  return new Date(y, m - 1, d).toLocaleDateString(
    undefined,
    opts ?? { weekday: 'long', month: 'long', day: 'numeric' },
  )
}

/** ms until just past the next local midnight (+2s slack for timer drift). */
export function msToNextMidnight(): number {
  const now = new Date()
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return Math.max(1000, next.getTime() - now.getTime() + 2000)
}
