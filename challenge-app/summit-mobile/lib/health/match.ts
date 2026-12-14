import type { Workout } from './provider.ts'

export type Review = {
  continuous: boolean
  outdoor: boolean
  spacingConfirmed: boolean
  day: string
}
export type Match = 'short' | 'duplicate' | 'overlap' | 'gap' | 'confirm' | 'eligible'

/** Negative for intersecting intervals. Actual endpoints determine separation in either logging order. */
export function gapMs(a: Workout, b: Workout): number {
  return Math.max(a.startMs, b.startMs) - Math.min(a.endMs, b.endMs)
}

function valid(w: Workout): boolean {
  return (
    !!w.id &&
    Number.isFinite(w.durationSec) &&
    w.durationSec > 0 &&
    Number.isFinite(w.startMs) &&
    Number.isFinite(w.endMs) &&
    w.endMs - w.startMs >= w.durationSec * 1000
  )
}

/** Strict 75 Hard only. Pass the accepted sessions for the assigned day and attempt.
 * Re-run upon reassignment. Eligibility never writes to the record or fills another slot.
 */
export function match(
  w: Workout,
  used: readonly Workout[],
  review: Review,
  slot: 'outdoor' | 'either',
): Match {
  if (used.some((prev) => prev.id === w.id)) return 'duplicate'
  if (!valid(w) || !used.every(valid)) return 'confirm'
  if (w.durationSec < 45 * 60) return 'short'
  const gaps = used.map((prev) => gapMs(w, prev))
  if (gaps.some((gap) => gap < 0)) return 'overlap'
  if (gaps.some((gap) => gap < 3 * 60 * 60 * 1000)) return 'gap'
  if (used.length >= 2 || !review.continuous || (used.length && !review.spacingConfirmed)) return 'confirm'
  if (slot === 'outdoor' && !review.outdoor) return 'confirm'
  if (review.outdoor && w.indoor === true) return 'confirm'
  const date = new Date(review.day + 'T00:00:00Z')
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== review.day) return 'confirm'
  return 'eligible'
}
