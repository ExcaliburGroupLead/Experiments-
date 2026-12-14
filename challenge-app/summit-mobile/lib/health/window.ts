// Encode local clock fields on a neutral timeline so the device zone never
// participates. These values are only for clock comparisons, not read windows.
function wallTime(format: Intl.DateTimeFormat, instant: number): number {
  const parts: Record<string, number> = {}
  for (const { type, value } of format.formatToParts(instant)) {
    if (type !== 'literal') parts[type] = Number(value)
  }
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour % 24, parts.minute, parts.second)
}

function boundary(format: Intl.DateTimeFormat, wall: number): number {
  // Probe the offsets on each side of a possible transition. In a fold, the
  // pre-transition offset gives the earlier of the two real clock readings.
  const offsetAt = (instant: number) => wallTime(format, instant) - instant
  const probe = 24 * 60 * 60 * 1000
  const before = wall - offsetAt(wall - probe)
  if (wallTime(format, before) === wall) return before
  const after = wall - offsetAt(wall + probe)
  if (wallTime(format, after) === wall) return after

  // Neither offset maps to this clock reading. Locate the exact discontinuity,
  // including transitions that skip only part of an hour.
  let lo = after
  let hi = before
  if (lo >= hi || wallTime(format, lo) >= wall || wallTime(format, hi) < wall)
    throw new RangeError('Could not resolve the local clock change.')
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2000) * 1000
    if (wallTime(format, mid) < wall) lo = mid
    else hi = mid
  }
  return hi
}

/** Query [startMs, endMs) for the assigned day, using the attempt's frozen zone and rollover. */
export function windowFor(day: string, zone: string, cutoff: number): { startMs: number; endMs: number } {
  const calendar = new Date(day + 'T00:00:00Z')
  if (
    !/^\d{4}-\d\d-\d\d$/.test(day) ||
    day < '1900-01-01' ||
    day > '2199-12-31' ||
    !Number.isFinite(calendar.valueOf()) ||
    calendar.toISOString().slice(0, 10) !== day
  )
    throw new RangeError('Choose a valid calendar day.')
  if (!Number.isInteger(cutoff) || cutoff < 0 || cutoff > 6)
    throw new RangeError('Choose a cutoff of 0–6 hours.')
  if (!zone || /^[+-]/.test(zone)) throw new RangeError('Use a named time zone.')
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  calendar.setUTCHours(cutoff)
  const startMs = boundary(format, calendar.valueOf())
  calendar.setUTCDate(calendar.getUTCDate() + 1)
  const endMs = boundary(format, calendar.valueOf())
  return { startMs, endMs }
}
