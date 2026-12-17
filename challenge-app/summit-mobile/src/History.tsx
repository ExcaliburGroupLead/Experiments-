import { Agenda, AgendaMark } from './Agenda'
import { monthAgenda, taskCount } from '../lib/core/agenda'
import { YearView } from './YearView'
import { Rewards } from './Rewards'
import { Recap } from './Extras'
import { type ComponentRef, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { ChevronLeft, ChevronRight, Flag, PenLine, Check } from 'lucide-react-native'
import { Art, Bar, C, Card, Txt, useSummit } from './ui'
import { addDays, dayNumFor, mondayOf } from '../lib/dates'
import { planDetail, planInsights, plansInRange, scoreCaption } from '../lib/core/insights'
import {
  definition,
  fmt,
  fullDate,
  hasPartialHistory,
  historyItems,
  historySummary,
  label,
  pct,
  range,
  type IconName,
  type State,
} from '../lib/model'

const periods = ['7 days', '30 days', '90 days', '2027'] as const
type Period = (typeof periods)[number]
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const startOfMonth = (d: string) => d.slice(0, 7) + '-01'
const nextMonth = (d: string) => startOfMonth(addDays(startOfMonth(d), 32))
const dateNumber = (d: string) => Number(d.slice(-2))
type Day = { date: string; n: number; done: number; rate: number }
type HabitStat = { id: string; title: string; icon: IconName; done: number; n: number }

function dayLabel(day: Day, now: string) {
  const info = !day.n
    ? 'No scheduled habits'
    : day.date > now
      ? day.n + ' scheduled'
      : day.done + ' of ' + day.n + ' completed'
  return fullDate(day.date) + ', ' + info
}

// Group attempts of a single challenge, but preserve distinct custom habits with identical titles.
// Unscheduled dates are neutral. Future dates appear in the map but never count toward a rate.
function periodStats(s: State, now: string, period: Period) {
  const year = period === '2027'
  const count = year ? 365 : Number.parseInt(period, 10)
  const start = year ? '2027-01-01' : addDays(now, 1 - count)
  const groups = new Map<string, HabitStat>()
  let done = 0,
    due = 0,
    perfect = 0,
    best = 0,
    sequence = 0
  const days: Day[] = range(count).map((i) => {
    const date = addDays(start, i)
    const rows = historyItems(s, date)
    const day: Day = { date, n: rows.length, done: 0, rate: 0 }
    if (date > now || !rows.length) return day
    for (const row of rows) {
      const id = row.run ? row.run.defId + ':' + row.task : 'habit:' + row.key
      let entry = groups.get(id)
      if (!entry) {
        entry = {
          id,
          title: row.title + (row.run?.defId === 'soft75' ? ' · Soft' : ''),
          icon: row.icon,
          n: 0,
          done: 0,
        }
        groups.set(id, entry)
      }
      entry.n++
      if (row.done) {
        day.done++
        entry.done++
      }
    }
    due += day.n
    done += day.done
    day.rate = pct(day.done, day.n)
    if (day.done === day.n) {
      perfect++
      best = Math.max(best, ++sequence)
    } else sequence = 0
    return day
  })
  const habits = Array.from(groups.values()).sort((a, b) => a.done / a.n - b.done / b.n)
  return { days, due, done, perfect, best, habits }
}

type CalendarDay = Day & { inMonth: boolean; reflection: boolean; marker?: string }

function calendarMonth(s: State, month: string, now: string) {
  const start = mondayOf(month)
  const end = nextMonth(month)
  const weekCount = Math.ceil((dayNumFor(start, end) - 1) / 7)
  const markers = new Map<string, string>()
  const mark = (date: string, title: string) => {
    markers.set(date, [markers.get(date), title].filter(Boolean).join(' · '))
  }
  for (const r of s.runs) {
    if (r.archived) continue
    mark(r.startDate, definition(r).name + ' starts')
    mark(addDays(r.startDate, 74), definition(r).name + ' day 75')
  }
  const plans = plansInRange(s.challenges, month, addDays(end, -1))
  for (const a of plans) {
    mark(a.start, a.plan.title + ' starts')
    if (!s.challenges?.retired?.[a.id]) mark(a.lastDay, a.plan.title + ' ends')
  }
  let logged = 0,
    due = 0,
    perfect = 0
  const weeks = range(weekCount).map((w) =>
    range(7).map((i): CalendarDay => {
      const date = addDays(start, 7 * w + i)
      const inMonth = date >= month && date < end
      const row = historySummary(s, date)
      if (inMonth && date <= now) {
        logged += row.done
        due += row.n
        if (row.full) perfect++
      }
      return { date, inMonth, reflection: Boolean(s.journal[date]), marker: markers.get(date), ...row }
    }),
  )
  return { weeks, logged, due, perfect, hasPlans: plans.length > 0 }
}

function PartialHistory() {
  return (
    <Txt size={14} color={C.muted} style={css.description}>
      Partial history · For attempts without an end date, only logged days count.
    </Txt>
  )
}

export function CalendarScreen() {
  const { s, now, day, pick } = useSummit()
  const [month, show] = useState(() => startOfMonth(day))
  const { weeks, logged, due, perfect, hasPlans } = useMemo(
    () => calendarMonth(s, month, now),
    [s, month, now],
  )
  const agenda = useMemo(() => monthAgenda(s.planner, month, now), [s.planner, month, now])
  const monthName = label(month, { month: 'long', year: 'numeric' })
  const milestones = weeks.flat().filter((row) => row.inMonth && !!row.marker)
  return (
    <>
      <Card style={{ paddingHorizontal: 8, paddingTop: 7, gap: 8 }}>
        <View style={css.between}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            disabled={month <= '1900-01-01'}
            style={press}
            onPress={() => show(startOfMonth(addDays(month, -1)))}
          >
            <ChevronLeft size={21} color={C.text} />
          </Pressable>
          <Txt size={19} bold style={css.center}>
            {monthName}
          </Txt>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            disabled={month >= '2199-12-01'}
            style={press}
            onPress={() => show(nextMonth(month))}
          >
            <ChevronRight size={21} color={C.text} />
          </Pressable>
        </View>
        <View style={css.row}>
          {weekdays.map((w) => (
            <View key={w} style={css.column}>
              <Txt size={12} bold color={C.muted}>
                {w}
              </Txt>
            </View>
          ))}
        </View>
        <View style={{ gap: 4 }}>
          {weeks.map((week) => (
            <View key={week[0].date} style={css.row}>
              {week.map((cell) => {
                const planned = agenda.rows.get(cell.date)
                const today = cell.date === now
                const complete = cell.n > 0 && cell.rate === 100 && cell.date <= now
                return (
                  <Pressable
                    key={cell.date}
                    accessibilityRole="button"
                    accessibilityLabel={[
                      dayLabel(cell, now),
                      today && 'Today',
                      planned && taskCount(planned),
                      cell.marker,
                      cell.reflection && 'Reflection',
                    ]
                      .filter(Boolean)
                      .join(', ')}
                    accessibilityHint="Open daily checklist"
                    onPress={() => pick(cell.date)}
                    disabled={cell.date < '1900-01-01' || cell.date > '2199-12-31'}
                    style={({ pressed }) => [
                      css.date,
                      complete && css.full,
                      today && css.today,
                      !cell.inMonth && css.dim,
                      pressed && css.highlighted,
                    ]}
                  >
                    <View style={css.marks}>
                      {planned && <AgendaMark />}
                      {cell.marker && <Flag size={10} color={C.acid} fill={C.acid} />}
                      {cell.reflection && <PenLine size={10} color={C.text} />}
                    </View>
                    <Txt bold size={15} color={today || complete ? C.acid : !cell.inMonth ? C.muted : C.text}>
                      {dateNumber(cell.date)}
                    </Txt>
                    <View style={css.dateFoot}>
                      {complete ? (
                        <Check size={13} strokeWidth={3} color={C.acid} />
                      ) : cell.n > 0 && cell.date <= now ? (
                        <View style={css.track}>
                          <View style={[css.tint, { width: `${cell.rate}%` }]} />
                        </View>
                      ) : null}
                    </View>
                  </Pressable>
                )
              })}
            </View>
          ))}
        </View>
        <View style={[css.between, css.rule, { paddingHorizontal: 8, flexWrap: 'wrap' }]}>
          <View style={css.legend}>
            <Flag color={C.acid} size={13} />
            <Txt size={13} color={C.muted}>
              Milestone
            </Txt>
            <PenLine color={C.text} size={13} />
            <Txt size={13} color={C.muted}>
              Note
            </Txt>
            {agenda.total > 0 && (
              <>
                <AgendaMark />
                <Txt size={13} color={C.muted}>
                  Tasks
                </Txt>
              </>
            )}
          </View>
          <Pressable
            style={press}
            accessibilityRole="button"
            accessibilityLabel="Show this month"
            onPress={() => show(startOfMonth(now))}
          >
            <Txt color={C.acid} size={14} bold>
              Today
            </Txt>
          </Pressable>
        </View>
        {hasPlans && (
          <Txt color={C.muted} size={14} style={{ paddingHorizontal: 8 }}>
            Checkmarks cover 75 programs and recurring habits. Tap a date for all tasks. Other challenge
            scores appear in Insights.
          </Txt>
        )}
        {milestones.map((row) => (
          <Pressable
            key={row.date}
            accessibilityRole="button"
            onPress={() => pick(row.date)}
            style={({ pressed }) => [css.event, pressed && css.highlighted]}
          >
            <Flag size={17} color={C.acid} />
            <View style={css.flex}>
              <Txt size={15} bold>
                {row.marker}
              </Txt>
            </View>
            <Txt size={14} color={C.muted}>
              {label(row.date)}
            </Txt>
            <ChevronRight size={16} color={C.muted} />
          </Pressable>
        ))}
      </Card>
      <Agenda agenda={agenda} key={month} />
      <Card>
        <View style={css.between}>
          <Txt size={18} bold style={css.flex}>
            {hasPlans ? '75 programs & habits' : 'Month summary'}
          </Txt>
          <Txt bold color={C.acid} size={22}>
            {due ? pct(logged, due) + '%' : '—'}
          </Txt>
        </View>
        <Bar rate={pct(logged, due)} />
        <Txt size={14} color={C.muted}>
          {due
            ? `${fmt(logged)} of ${fmt(due)} habits complete · ${perfect} perfect ${perfect === 1 ? 'day' : 'days'}`
            : month > now
              ? 'Choose a date to preview your planned habits.'
              : 'No habits due this month.'}
        </Txt>
        {hasPartialHistory(s, month, addDays(nextMonth(month), -1)) && <PartialHistory />}
      </Card>
    </>
  )
}

type DataProps = { days: Day[]; now: string; pick: (date: string) => void }

function Bars({ days, now, pick }: DataProps) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  const weekly = days.length === 7
  const bars = days.map((d) => (
    <Pressable
      key={d.date}
      onPress={() => pick(d.date)}
      accessibilityRole="button"
      accessibilityLabel={dayLabel(d, now)}
      accessibilityHint="Open daily checklist"
      style={({ pressed }) => [
        css.column,
        { gap: 8 },
        !weekly && { width: 44, flex: 0 },
        pressed && css.highlighted,
      ]}
    >
      <View style={[css.tower, !d.n && css.dim]}>
        {!!d.rate && <View style={[css.fill, { height: `${d.rate}%` }]} />}
      </View>
      <Txt size={12} color={d.date === now ? C.acid : C.muted}>
        {weekly ? label(d.date, { weekday: 'short' }) : dateNumber(d.date)}
      </Txt>
    </Pressable>
  ))
  return weekly ? (
    <View style={css.row}>{bars}</View>
  ) : (
    <ScrollView
      horizontal
      ref={scroller}
      showsHorizontalScrollIndicator={false}
      onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}
    >
      {bars}
    </ScrollView>
  )
}

const heat = ['#303339', '#4A6131', '#779C38', '#9BCD40', C.acid]
const step = 44

function Heatmap({ days, now, pick }: DataProps) {
  const first = mondayOf(days[0].date)
  const pad = dayNumFor(first, days[0].date) - 1
  const weeks = Math.ceil((pad + days.length) / 7)
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  const activeCol = Math.floor((dayNumFor(first, now) - 1) / 7)
  const headings = range(weeks).map((i) =>
    label(i === 0 ? days[0].date : addDays(first, i * 7), { month: 'short' }),
  )
  const startCol = Math.max(0, Math.min(weeks - 1, activeCol) - 4)
  return (
    <>
      <View style={css.row}>
        <View style={{ paddingTop: 26, width: 22 }}>
          {weekdays.map((w) => (
            <View key={w} style={css.heatLabel}>
              <Txt color={C.muted} size={12}>
                {w[0]}
              </Txt>
            </View>
          ))}
        </View>
        <ScrollView
          ref={scroller}
          horizontal
          showsHorizontalScrollIndicator={false}
          onContentSizeChange={() => scroller.current?.scrollTo({ x: startCol * step, animated: false })}
        >
          {headings.map((month, col) => (
            <View key={col} style={{ width: step }}>
              <View style={{ height: 26 }}>
                {(col === 0 || headings[col - 1] !== month) && (
                  <Txt color={C.muted} size={12} bold>
                    {month}
                  </Txt>
                )}
              </View>
              {range(7).map((row) => {
                const day = days[col * 7 + row - pad]
                if (!day) return <View style={css.heatLabel} key={row} />
                const future = day.date > now
                const tint = future || !day.n ? C.panel : heat[Math.ceil(day.rate / 25)]
                return (
                  <Pressable
                    key={day.date}
                    accessibilityRole="button"
                    accessibilityLabel={dayLabel(day, now)}
                    accessibilityHint="Open daily checklist"
                    onPress={() => pick(day.date)}
                    style={({ pressed }) => [css.square, pressed && css.highlighted]}
                  >
                    <View
                      style={[
                        css.dot,
                        { backgroundColor: tint },
                        (future || !day.n) && { borderColor: C.line },
                        day.date === now && { borderColor: C.text },
                      ]}
                    >
                      <Txt size={12} color={future || !day.n ? C.muted : day.rate > 25 ? C.bg : C.text}>
                        {dateNumber(day.date)}
                      </Txt>
                    </View>
                  </Pressable>
                )
              })}
            </View>
          ))}
        </ScrollView>
      </View>
      <View style={[css.legend, { alignSelf: 'center' }]}>
        <Txt size={12} color={C.muted}>
          0%
        </Txt>
        {heat.map((color) => (
          <View key={color} style={[css.swatch, { backgroundColor: color }]} />
        ))}
        <Txt size={12} color={C.muted}>
          100%
        </Txt>
      </View>
    </>
  )
}

function Metric({ title, value, primary }: { title: string; value: string; primary?: boolean }) {
  return (
    <Card style={{ flex: 1, padding: 14, gap: 5 }}>
      <Txt size={14} color={C.muted}>
        {title}
      </Txt>
      <Txt size={30} bold color={primary ? C.acid : C.text} style={css.number}>
        {value}
      </Txt>
    </Card>
  )
}

export function Insights() {
  const { s, now, pick } = useSummit()
  const [period, select] = useState<Period>('7 days')
  const { days, due, done, perfect, best, habits } = useMemo(
    () => periodStats(s, now, period),
    [s, now, period],
  )
  const start = days[0].date
  const end = days[days.length - 1].date
  const report = useMemo(() => planInsights(s.challenges, start, end, now), [s.challenges, start, end, now])
  return (
    <>
      <YearView />
      <Recap />
      <Rewards />
      <View style={css.segments}>
        {periods.map((p) => (
          <Pressable
            key={p}
            accessibilityRole="button"
            accessibilityState={{ selected: period === p }}
            onPress={() => select(p)}
            style={({ pressed }) => [css.segment, period === p && css.chosen, pressed && css.highlighted]}
          >
            <Txt size={14} bold={period === p} color={period === p ? C.acid : C.muted}>
              {p}
            </Txt>
          </Pressable>
        ))}
      </View>
      {report && (
        <>
          <Card>
            <View style={css.between}>
              <Txt size={19} bold style={css.flex}>
                Challenge plans
              </Txt>
              {report.required > 0 && (
                <Txt size={22} bold color={C.acid}>
                  {pct(report.earned, report.required)}%
                </Txt>
              )}
            </View>
            <Txt size={14} color={C.muted}>
              {scoreCaption(report)}
            </Txt>
            {report.rows.map((row) => (
              <View key={row.id} style={[css.rule, { gap: 6 }]}>
                <View style={[css.between, { flexWrap: 'wrap' }]}>
                  <Txt bold size={16} style={css.flex}>
                    {row.title}
                  </Txt>
                  {row.required > 0 && (
                    <Txt bold size={15} color={C.acid}>
                      {row.earned} / {row.required}
                    </Txt>
                  )}
                </View>
                {row.required > 0 && <Bar rate={pct(row.earned, row.required)} />}
                <Txt color={C.muted} size={14} style={css.description}>
                  {planDetail(row, now)}
                </Txt>
              </View>
            ))}
          </Card>
          <Txt bold size={19}>
            75 programs & recurring habits
          </Txt>
        </>
      )}
      <View style={{ gap: 10 }}>
        <View style={css.rowSpace}>
          <Metric title="Completion" value={due ? pct(done, due) + '%' : '—'} primary />
          <Metric title="Habits done" value={fmt(done)} />
        </View>
        <View style={css.rowSpace}>
          <Metric title="Perfect days" value={String(perfect)} />
          <Metric title="Best streak" value={String(best)} />
        </View>
      </View>
      <Card style={{ gap: 16 }}>
        <View style={{ gap: 4 }}>
          <Txt size={19} bold>
            Daily consistency
          </Txt>
          <Txt size={14} color={C.muted}>
            {start.slice(0, 4) === end.slice(0, 4) ? label(start) : fullDate(start)} – {fullDate(end)}
          </Txt>
        </View>
        {days.length <= 30 ? (
          <Bars key={period} days={days} now={now} pick={pick} />
        ) : (
          <Heatmap key={period} days={days} now={now} pick={pick} />
        )}
        <Txt size={14} color={C.muted} style={css.description}>
          {due
            ? `${fmt(done)} of ${fmt(due)} habits complete. ${period === '7 days' ? 'Tap any day to open its log.' : 'Swipe to explore. Tap a day to open its log.'}`
            : start > now
              ? 'Practice stays in December. Your 2027 stats start January 1.'
              : 'No habits due in this period.'}
        </Txt>
        {hasPartialHistory(s, start, end) && <PartialHistory />}
      </Card>
      <Card>
        <Txt bold size={19}>
          By habit
        </Txt>
        {habits.length === 0 && (
          <Txt color={C.muted} size={14}>
            Nothing scheduled yet.
          </Txt>
        )}
        {habits.map((h) => {
          const rate = pct(h.done, h.n)
          return (
            <View
              key={h.id}
              style={[css.rowSpace, { alignItems: 'center' }]}
              accessible
              accessibilityLabel={h.title + ', ' + h.done + ' of ' + h.n + ' completed, ' + rate + ' percent'}
            >
              <Art icon={h.icon} />
              <View style={[css.flex, { gap: 6 }]}>
                <View style={css.between}>
                  <View style={css.flex}>
                    <Txt bold size={15}>
                      {h.title}
                    </Txt>
                  </View>
                  <Txt color={C.muted} size={13}>
                    {h.done} / {h.n}
                  </Txt>
                </View>
                <Bar rate={rate} />
              </View>
              <Txt color={rate === 100 ? C.acid : C.text} bold size={15} style={css.percent}>
                {rate}%
              </Txt>
            </View>
          )
        })}
      </Card>
    </>
  )
}

function press({ pressed }: { pressed: boolean }) {
  return [css.button, pressed && css.highlighted]
}

const css = StyleSheet.create({
  row: { flexDirection: 'row' },
  rowSpace: { flexDirection: 'row', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  column: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, textAlign: 'center', letterSpacing: -0.4 },
  flex: { flex: 1, minWidth: 0 },
  button: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  date: {
    flex: 1,
    minHeight: 54,
    marginHorizontal: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 1,
  },
  marks: { flexDirection: 'row', gap: 3, alignItems: 'center', height: 13 },
  dateFoot: { height: 15, justifyContent: 'center', alignItems: 'center' },
  track: { width: 22, height: 4, borderRadius: 2, backgroundColor: '#393C42', overflow: 'hidden' },
  tint: { height: 4, backgroundColor: C.acid, borderRadius: 2 },
  full: { backgroundColor: '#252F19' },
  today: { borderColor: C.acid, backgroundColor: '#242B19' },
  dim: { opacity: 0.5 },
  highlighted: { opacity: 0.6, backgroundColor: C.line },
  event: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44, paddingHorizontal: 8 },
  rule: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 7 },
  legend: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  segments: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.panel,
  },
  segment: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  chosen: { backgroundColor: '#2A341B' },
  number: { letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  description: { lineHeight: 20 },
  percent: { width: 48, textAlign: 'right', fontVariant: ['tabular-nums'] },
  tower: {
    height: 126,
    width: '59%',
    maxWidth: 42,
    borderRadius: 7,
    overflow: 'hidden',
    backgroundColor: '#2A2D31',
    justifyContent: 'flex-end',
  },
  fill: { backgroundColor: C.acid, borderRadius: 7, minHeight: 2 },
  heatLabel: { height: step, justifyContent: 'center' },
  square: { width: step, height: step, alignItems: 'center', justifyContent: 'center' },
  dot: {
    width: step - 4,
    height: step - 4,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
    borderColor: 'transparent',
    borderWidth: 1.5,
  },
  swatch: { width: 14, height: 14, borderRadius: 3 },
})
