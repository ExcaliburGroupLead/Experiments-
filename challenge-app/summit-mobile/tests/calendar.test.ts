import test from 'node:test'
import assert from 'node:assert/strict'
import { taskCalendar } from '../lib/core/calendar.ts'
import type { DayTask } from '../lib/core/planner.ts'

const task: DayTask = {
  id: 'task-1',
  title: 'Walk the dog',
  day: '2027-01-01',
  time: '00:05',
  priority: 'normal',
  main: false,
  done: false,
  tag: 'secret-tag',
  goalId: 'secret-goal',
  subtasks: [{ id: 'step', title: 'private note', done: false }],
}
const stamp = new Date('2026-12-31T23:15:42.791-06:00')
const unfold = (s: string) => s.replace(/\r\n /g, '')

test('calendar keeps local task date and time, UTC timestamp and relative ten-minute reminder', () => {
  const ics = taskCalendar(task, stamp)
  const lines = ics.split('\r\n')
  assert.equal(lines[0], 'BEGIN:VCALENDAR')
  assert.deepEqual(lines.slice(-3), ['END:VEVENT', 'END:VCALENDAR', ''])
  assert.ok(lines.includes('DTSTART:20270101T000500'))
  assert.ok(lines.includes('DTSTAMP:20270101T051542Z'))
  assert.ok(lines.includes('UID:task-1@summit.local'))
  assert.ok(lines.includes('SUMMARY:Walk the dog'))
  assert.deepEqual(lines.slice(lines.indexOf('BEGIN:VALARM'), lines.indexOf('END:VALARM') + 1), [
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT10M',
    'DESCRIPTION:Task in 10 minutes',
    'END:VALARM',
  ])
  assert.doesNotMatch(ics, /secret-tag|secret-goal|private note|TZID/)
  assert.match(
    taskCalendar({ ...task, day: '2028-02-29', time: '23:59' }, stamp),
    /DTSTART:20280229T235900\r\n/,
  )
})

test('calendar escapes untrusted title text without allowing new properties', () => {
  const title = 'Focus, read; C:\\ideas\r\nATTENDEE:example\nEND:VEVENT\rline\u0000'
  const ics = unfold(taskCalendar({ ...task, title }, stamp))
  const lines = ics.split('\r\n')
  assert.ok(lines.includes('SUMMARY:Focus\\, read\\; C:\\\\ideas\\nATTENDEE:example\\nEND:VEVENT\\nline'))
  assert.equal(lines.filter((l) => l.startsWith('ATTENDEE')).length, 0)
  assert.equal(lines.filter((l) => l === 'END:VEVENT').length, 1)
  assert.doesNotMatch(ics.replaceAll('\r\n', ''), /[\n\r]/)
})

test('calendar folds long UID and Unicode title by UTF-8 octets without splitting code points', () => {
  const title = '💫你é'.repeat(28)
  const id = 'x'.repeat(100)
  const ics = taskCalendar({ ...task, title, id }, stamp)
  assert.match(ics, /\r\n /)
  for (const line of ics.split('\r\n')) {
    assert.ok(Buffer.byteLength(line) <= 75)
    assert.equal(Buffer.from(line).toString('utf8'), line)
  }
  assert.ok(unfold(ics).includes('SUMMARY:' + title + '\r\n'))
  assert.ok(unfold(ics).includes('UID:' + id + '@summit.local\r\n'))
})

test('untimed and malformed schedules never produce calendar events', () => {
  assert.throws(() => taskCalendar({ ...task, time: undefined }, stamp), /task time/)
  assert.throws(() => taskCalendar({ ...task, day: '2027-02-29' }, stamp))
  assert.throws(() => taskCalendar({ ...task, time: '24:00' }, stamp))
  assert.throws(() => taskCalendar({ ...task, id: 'abc\nX-TEST:bad' }, stamp))
})
