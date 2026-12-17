import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyPlanner, type DayTask } from '../lib/core/planner.ts'
import { monthAgenda, taskCount } from '../lib/core/agenda.ts'
import { initial, historySummary } from '../lib/model.ts'
import { promote } from '../lib/core/archive.ts'

const now = '2027-01-15'
const task = (id: string, day: string, details: Partial<DayTask> = {}): DayTask => ({
  id,
  title: id,
  day,
  priority: 'normal',
  tag: '',
  main: false,
  done: false,
  subtasks: [],
  ...details,
})

test('month agenda counts planned work separately from the 75 checklist and uses scheduled dates after a move', () => {
  const s = initial()
  assert.equal(monthAgenda(s.planner, now, now).total, 0)
  const planner = {
    ...emptyPlanner(),
    tasks: [
      task('old', '2026-12-31', { done: true }),
      task('next', '2027-02-01'),
      task('rescheduled', now, { series: { id: 'a', cadence: 'weekly', date: '2026-12-31' } }),
      task('draft', now, { done: true, main: true }),
    ],
  }
  const agenda = monthAgenda(planner, '2027-01-01', now)
  assert.equal(agenda.total, 2)
  assert.equal(agenda.done, 1)
  assert.equal(agenda.dates.length, 1)
  assert.equal(agenda.rows.get(now)?.title, 'rescheduled')
  assert.equal(taskCount(agenda.dates[0]), '1 of 2 planned tasks complete')
  assert.deepEqual(historySummary({ ...promote(s), planner }, now), historySummary(s, now))
})

test('compact agenda previews the next two open days with the same priority as Daily plan', () => {
  const tasks = [
    task('tomorrow', '2027-01-16', { time: '00:30' }),
    task('finished', '2027-01-13', { done: true }),
    task('yesterday', '2027-01-14', { time: '12:00' }),
    task('early', now, { priority: 'high', time: '07:00' }),
    task('main', now, { main: true, time: '15:20' }),
    task('later', '2027-01-21'),
  ]
  const agenda = monthAgenda({ ...emptyPlanner(), tasks }, now, now)
  assert.deepEqual(
    agenda.preview.map((row) => row.title),
    ['main', 'tomorrow'],
  )
  assert.deepEqual(
    agenda.preview.map((row) => row.detail),
    ['Main task · 3:20 PM', '12:30 AM'],
  )
  assert.equal(agenda.rows.get('2027-01-14')?.detail, 'Overdue · 12:00 PM')
  assert.deepEqual(
    agenda.dates.map((row) => row.day),
    ['2027-01-13', '2027-01-14', now, '2027-01-16', '2027-01-21'],
  )
  assert.equal(tasks[0].id, 'tomorrow')
})

test('past months preview the latest unfinished days and retain completed dates for review', () => {
  const tasks = ['2028-02-01', '2028-02-28', '2028-02-29'].map((d) =>
    task(d, d, { done: d === '2028-02-29' }),
  )
  const agenda = monthAgenda({ ...emptyPlanner(), tasks }, '2028-02-01', '2028-03-01')
  assert.deepEqual(
    agenda.preview.map((row) => row.day),
    ['2028-02-01', '2028-02-28'],
  )
  assert.equal(agenda.rows.get('2028-02-29')?.detail, 'Complete')
  const finished = monthAgenda(
    { ...emptyPlanner(), tasks: tasks.map((t) => ({ ...t, done: true })) },
    '2028-02-01',
    '2028-03-01',
  )
  assert.deepEqual(
    finished.preview.map((row) => row.day),
    ['2028-02-28', '2028-02-29'],
  )
})
