import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initial, week, validate } from '../lib/model.ts'
import { addDays } from '../lib/dates.ts'
import { promote } from '../lib/core/archive.ts'
import { recap, recapLines } from '../lib/core/recap.ts'

test('weekly summary assigns the correct focus, due dates and optional scores over the year boundary', () => {
  const task = {
    title: 'Plan the trip',
    id: 't',
    day: '2027-01-01',
    main: false,
    priority: 'normal',
    tag: '',
    subtasks: [],
    done: true,
  }
  const s = validate({
    ...promote(initial()),
    planner: {
      tasks: [
        task,
        { ...task, id: 'u', day: '2027-01-02', done: false },
        { ...task, id: 'v', day: '2026-12-25' },
      ],
      sessions: [{ id: 'f', day: '2027-01-01', taskId: 't', minutes: 25 }],
      breaks: [],
    },
    journal: {
      '2027-01-02': { mood: 2, note: '', rating: 10 },
      '2027-01-01': { mood: 3, note: '', rating: 9 },
      '2026-12-31': { mood: 1, note: 'No rating' },
      '2026-12-26': { mood: 5, note: '', rating: 6 },
      '2026-12-25': { mood: 0, note: '', rating: 8 },
    },
  })
  const lines = recapLines(s, '2027-01-01')
  assert.deepEqual(lines.stats, ['1 / 1', '25 min', '7.5 / 10'])
  assert.deepEqual(lines.prior, ['1 / 1', '0 min', '8.0 / 10'])
  assert.equal(lines.days, 2)
  assert.equal(recap(s, '2027-01-01').pattern, undefined)
})
test('rating patterns require three rated dates per group and exclude planned breaks and today', () => {
  const now = '2027-03-16'
  const s = promote(initial())
  const h = {
    title: 'Meditate',
    id: 'meditation',
    kind: 'count' as const,
    weekdays: week,
    step: 1,
    target: 10,
    unit: 'min',
    icon: 'mind' as const,
    start: '2027-01-01',
    archived: false,
    logs: {} as Record<string, number>,
  }
  s.habits.push(h)
  for (let i = 0; i <= 6; i++) {
    const d = addDays(now, -i)
    s.journal[d] = { rating: i > 3 ? 8 : 6, note: '', mood: 0 }
    if (i > 3) h.logs[d] = 10
  }
  const rest = addDays(now, -1)
  const off = { ...s, planner: { tasks: [], sessions: [], breaks: [{ day: rest, habitId: h.id }] } }
  assert.equal(recap(validate(off), now).pattern, undefined)
  assert.deepEqual(recap(s, now).pattern, {
    title: 'Meditate',
    hit: '8.0',
    miss: '6.0',
    logged: 3,
    skipped: 3,
  })
})
