/** Keep one snapshot per query window in memory. A manual override is independent. */
export type Steps = { health: number | null; manual: number | null; stale: boolean }
export const blank: Steps = Object.freeze({ health: null, manual: null, stale: false })

export function readSteps(old: Steps, n: number | null): Steps {
  if (n === null) return { ...old, stale: true }
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError('Expected a nonnegative step count.')
  return { ...old, health: n, stale: false }
}

// A stale snapshot can be displayed with a warning, but cannot earn fresh credit.
export function effective(s: Steps): number | null {
  return s.manual ?? (s.stale ? null : s.health)
}
