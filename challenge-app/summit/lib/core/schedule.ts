import { addDays, mondayOf } from '../dates.ts'
import type { Run, State } from '../model.ts'

type MoveCheck = {
  error: 'invalid' | 'outside' | 'rest' | null
  toPractice: string[]
}

export function checkMove(run: Run | undefined, start: string, duration: number): MoveCheck {
  if (
    run?.archived ||
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > 365 ||
    !/^\d{4}-\d\d-\d\d$/.test(start) ||
    start < '1900-01-01' ||
    start > '2199-12-31' ||
    addDays(start, 0) !== start
  )
    return { error: 'invalid', toPractice: [] }

  const end = addDays(start, duration - 1)
  if (end > '2199-12-31') return { error: 'invalid', toPractice: [] }
  if (!run) return { error: null, toPractice: [] }

  const toPractice: string[] = []
  const rests = new Set<string>()
  for (const [date, log] of Object.entries(run.days)) {
    if (date > end) return { error: 'outside', toPractice: [] }
    if (date >= run.startDate && date < start) toPractice.push(date)
    if (run.defId === 'soft75' && log.workout?.rest) {
      // Practice and official days have separate Monday–Sunday allowances.
      const week = (date < start ? 'practice' : 'official') + mondayOf(date)
      if (rests.has(week)) return { error: 'rest', toPractice: [] }
      rests.add(week)
    }
  }
  return { error: null, toPractice: toPractice.sort() }
}

// Group only consecutive dates, so gaps never appear as affected check-ins.
function dateList(dates: string[], format: (date: string) => string) {
  const ranges: string[] = []
  for (let i = 0; i < dates.length; i++) {
    const first = dates[i]
    while (dates[i + 1] === addDays(dates[i], 1)) i++
    ranges.push(first === dates[i] ? format(first) : format(first) + ' – ' + format(dates[i]))
  }
  return ranges.join(', ')
}

export function previewMove(
  run: Run | undefined,
  start: string,
  duration: number,
  format: (date: string) => string,
) {
  const { error, toPractice } = checkMove(run, start, duration)
  const messages = {
    invalid: 'Choose a valid start date.',
    outside: 'Day ' + duration + ' would fall before your last check-in. Choose a later start.',
    rest: 'That date would put two rest days in the same week. Choose another start date.',
  }
  if (error || !run) return { error: error ? messages[error] : '', impact: '' }

  const toOfficial = Object.keys(run.days)
    .filter((date) => date >= start && date < run.startDate)
    .sort()
  const impact = toPractice.length
    ? 'These check-ins will become practice and leave your challenge totals. ' + dateList(toPractice, format)
    : toOfficial.length
      ? 'These practice check-ins will count toward the challenge. ' + dateList(toOfficial, format)
      : ''
  return { error: '', impact }
}

// A remote refresh or a local edit may replace the immutable run while confirmation is open.
// Reject an outdated preview instead of reclassifying dates the user did not see.
export function applyMove(state: State, seen: Run, start: string, duration: number, now: string): State {
  if (!state.runs.includes(seen) || seen.startDate === start || checkMove(seen, start, duration).error)
    return state
  const practice = [seen.practice || seen.startDate, now, start].sort()[0]
  return {
    ...state,
    runs: state.runs.map((run) => (run === seen ? { ...run, startDate: start, practice } : run)),
  }
}
