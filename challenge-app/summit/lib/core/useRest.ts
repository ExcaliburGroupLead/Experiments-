import { useState } from 'react'
import { addDays } from '../dates.ts'
import { localDay, scheduled, type Habit, type State } from '../model.ts'
import { changeBreak } from './planning.ts'
export function resting(s: State, day: string) {
  const off = new Set(s.planner?.breaks.filter((b) => b.day === day).map((b) => b.habitId))
  return s.habits.filter((h) => off.has(h.id) && !h.archived && scheduled(h, day))
}
export function useRest(
  s: State,
  id: string,
  day: string,
  now: string,
  update: (fn: (s: State) => State) => boolean,
) {
  const h = s.habits.find((x) => x.id === id)
  const min = h && h.start > now ? h.start : now
  const [date, setDate] = useState(() => {
    const d = day > min ? day : min
    if (h)
      for (let n = 0; n < 8; n++) {
        const k = addDays(d, n)
        if (scheduled(h, k) && !h.logs[k]) return k
      }
    return min
  })
  const [error, fail] = useState('')
  const planned = (s.planner?.breaks ?? [])
    .filter((b) => b.habitId === id)
    .map((b) => b.day)
    .sort()
    .reverse()
  const focused =
    (s.planner?.sessions ?? []).some((x) => x.habitId === id && x.day === date) ||
    (s.planner?.timer?.habitId === id && s.planner.timer.day === date)
  const reason =
    !h || date < min || !scheduled(h, date)
      ? 'Choose a scheduled day from today onward.'
      : planned.includes(date)
        ? 'Already planned for this date.'
        : focused || h.logs[date] > 0
          ? 'This day has progress or a focus session.'
          : ''
  function change(d: string, on: boolean) {
    fail('')
    try {
      if (update((v) => changeBreak(v, id, d, on, localDay(v.rollover)))) return true
    } catch {}
    fail('Couldn’t save the schedule. Check for changes and try again.')
    return false
  }
  return {
    h,
    date,
    choose: (d: string) => {
      setDate(d)
      fail('')
    },
    reason,
    planned,
    change,
    min,
    error,
  }
}
export function restLabel(h: Habit) {
  return 'Planned rest · ' + h.title
}
