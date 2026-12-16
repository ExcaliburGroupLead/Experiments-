import { taskSchema, type DayTask } from './planner.ts'

// iCalendar TEXT escapes are distinct from JSON. Strip control characters
// and turn line breaks into text so a title can't add calendar properties.
function escapeTitle(title: string) {
  return title
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/([\\,;])/g, '\\$1')
    .replace(/\r\n?|\n/g, '\\n')
    .trim()
}

// RFC 5545 folds at 75 UTF-8 octets including continuation whitespace.
// Iterate code points so each individual physical line is valid UTF-8.
function fold(line: string, utf8: TextEncoder) {
  let bytes = 0
  let out = ''
  for (const char of line) {
    const width = utf8.encode(char).length
    if (bytes + width > 75) {
      out += '\r\n '
      bytes = 1
    }
    out += char
    bytes += width
  }
  return out
}

export function taskCalendar(task: DayTask, created: Date): string {
  const { id, title, day, time } = taskSchema.parse(task)
  if (!time) throw Error('Set a task time before exporting.')
  const summary = escapeTitle(title)
  if (!summary) throw Error('Give the task a title before exporting.')
  // No TZID or Z on DTSTART means the calendar uses the local clock as
  // entered, even for times close to midnight. Only DTSTAMP is UTC.
  const start = day.replace(/-/g, '') + 'T' + time.replace(':', '') + '00'
  const stamp = created
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')
  const utf8 = new TextEncoder()
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Summit//Daily Plan//EN',
    'BEGIN:VEVENT',
    'UID:' + id + '@summit.local',
    'DTSTAMP:' + stamp,
    'DTSTART:' + start,
    'SUMMARY:' + summary,
    'CLASS:PRIVATE',
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT10M',
    'DESCRIPTION:Task in 10 minutes',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map((line) => fold(line, utf8))
    .join('\r\n')
}
