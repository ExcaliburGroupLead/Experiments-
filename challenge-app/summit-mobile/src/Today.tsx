import { RestStrip } from './Extras'
import { PlannerCard } from './Planner'
import { PlanPanel } from './PlanPanel'
import React, { useEffect, useState } from 'react'
import { Alert, ImageBackground, Pressable, StyleSheet, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Circle } from 'react-native-svg'
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flame,
  Minus,
  PenLine,
  Plus,
  Timer,
  Zap,
} from 'lucide-react-native'
import {
  activeRun,
  definition,
  fmt,
  fullDate,
  historyItems,
  historySummary,
  items,
  label,
  localDay,
  pct,
  runStats,
  streak,
  weekDays,
  type Item,
} from '../lib/model'
import { addDays } from '../lib/dates'
import { Art, badges, Bar, Button, C, Card, Display, Field, styles, Txt, useSummit } from './ui'
import { GoalLine } from './Goals'
import { device } from './store'

function Hero() {
  const { s, day, now, show } = useSummit()
  const r = s.runs.find((r) => !r.archived && activeRun(r, day)) || s.runs.find((r) => !r.archived)
  const stats = r && runStats(r, now)
  const miss = stats?.strict && stats.fail
  const status = !stats
    ? 'START HERE'
    : stats.win
      ? 'COMPLETE'
      : miss
        ? 'RESTART DUE'
        : stats.ended
          ? 'FINISHED'
          : stats.practice
            ? 'PRACTICE'
            : 'DAY ' + stats.day + ' OF 75'
  const caption =
    r && stats
      ? stats.win
        ? '75 days complete'
        : miss
          ? 'Missed day ' + miss + '  ·  Review attempt'
          : stats.practice
            ? 'Starts ' +
              label(r.startDate) +
              '  ·  ' +
              (1 - stats.day) +
              (stats.day === 0 ? ' day' : ' days') +
              ' to go'
            : stats.done + ' of 75 days complete'
      : 'Choose a 75-day challenge'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={status + ', ' + caption + '. Manage challenge'}
      onPress={() => show({ type: 'challenge', id: r?.id })}
      style={({ pressed }) => [css.hero, { opacity: pressed ? 0.85 : 1 }]}
    >
      <ImageBackground source={require('../assets/peak.jpg')} style={{ flex: 1 }} resizeMode="cover">
        <LinearGradient
          colors={['#0B0D0EEB', '#0B0D0E55', '#0B0D0E00']}
          start={{ x: 0, y: 0.45 }}
          end={{ x: 1, y: 0.45 }}
          style={css.heroInset}
        >
          <View style={[styles.row, { gap: 5 }]}>
            <Zap size={15} fill={miss ? C.red : C.acid} color={miss ? C.red : C.acid} />
            <Txt bold size={12} color={miss ? C.red : C.acid} style={{ letterSpacing: 1.3 }}>
              {status}
            </Txt>
          </View>
          <Display
            numberOfLines={1}
            adjustsFontSizeToFit
            size={60}
            style={{ marginLeft: -2, marginTop: -3, marginBottom: 1 }}
          >
            {r ? definition(r).name.toUpperCase() : 'SUMMIT'}
          </Display>
          <Txt size={14} bold style={{ textShadowColor: '#000', textShadowRadius: 6 }}>
            {caption}
          </Txt>
          {!!stats && !stats.practice && (
            <View style={{ marginTop: 13 }}>
              <Bar rate={pct(stats.done, 75)} />
            </View>
          )}
          <View style={css.heroMore}>
            <ArrowUpRight color={C.text} size={18} />
          </View>
        </LinearGradient>
      </ImageBackground>
    </Pressable>
  )
}

function Week() {
  const { s, day, now, pick, show } = useSummit()
  return (
    <View style={{ gap: 5 }}>
      <View style={[styles.line, { gap: 0 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Jump to date"
          style={[styles.row, { minHeight: 42, flex: 1, gap: 4 }]}
          onPress={() => show({ type: 'date' })}
        >
          <Txt bold size={18} numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1 }}>
            {day === now ? 'Today' : label(day, { weekday: 'long' })}
            <Txt size={16} color={C.muted}>
              {'  ' +
                label(
                  day,
                  day.slice(0, 4) === now.slice(0, 4)
                    ? undefined
                    : { month: 'short', day: 'numeric', year: 'numeric' },
                )}
            </Txt>
          </Txt>
          <ChevronDown size={16} color={C.muted} />
        </Pressable>
        {day !== now && (
          <Pressable onPress={() => pick(now)} style={{ padding: 8 }} accessibilityRole="button">
            <Txt size={13} color={C.acid} bold>
              Today
            </Txt>
          </Pressable>
        )}
        {[-7, 7].map((n) => {
          const D = n < 0 ? ChevronLeft : ChevronRight,
            d = addDays(day, n)
          return (
            <Pressable
              key={n}
              style={css.direction}
              disabled={d < '1900-01-01' || d > '2199-12-31'}
              accessibilityLabel={n < 0 ? 'Previous week' : 'Next week'}
              accessibilityRole="button"
              onPress={() => pick(d)}
            >
              <D size={20} color={C.muted} />
            </Pressable>
          )
        })}
      </View>
      <View style={[styles.line, { gap: 5 }]}>
        {weekDays(day).map((d) => {
          const a = historySummary(s, d),
            active = d === day
          return (
            <Pressable
              key={d}
              accessibilityRole="button"
              disabled={d < '1900-01-01' || d > '2199-12-31'}
              accessibilityState={{ selected: active }}
              accessibilityLabel={fullDate(d) + ', ' + a.done + ' of ' + a.n + ' complete'}
              onPress={() => pick(d)}
              style={[
                css.weekday,
                active
                  ? { backgroundColor: C.acid }
                  : d === now
                    ? { borderWidth: 1, borderColor: C.acid }
                    : null,
              ]}
            >
              <Txt size={11} bold color={active ? '#3d4b23' : C.muted}>
                {label(d, { weekday: 'short' }).slice(0, 1)}
              </Txt>
              <Txt size={17} bold color={active ? C.bg : d > now ? C.muted : C.text}>
                {Number(d.slice(-2))}
              </Txt>
              <View
                style={{
                  height: 4,
                  width: a.full ? 12 : 4,
                  borderRadius: 4,
                  backgroundColor: active ? C.bg : a.full ? C.acid : a.started ? '#73bdff' : '#383a3e',
                }}
              />
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

function Progress() {
  const { s, day, go, now } = useSummit(),
    a = historySummary(s, day)
  const count = streak(s, day > now ? now : day)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a.rate + '% complete. Open insights'}
      onPress={() => go('Insights')}
      style={[styles.card, styles.line, { paddingVertical: 13, paddingHorizontal: 13 }]}
    >
      <View style={css.ring}>
        <Svg width={64} height={64} style={StyleSheet.absoluteFill}>
          <Circle cx={32} cy={32} r={28} stroke="#33363a" strokeWidth={5} fill="none" />
          {a.rate > 0 && (
            <Circle
              cx={32}
              cy={32}
              r={28}
              stroke={C.acid}
              strokeLinecap="round"
              strokeWidth={5}
              strokeDasharray={[a.rate * 1.7593, 180]}
              transform="rotate(-90,32,32)"
              fill="none"
            />
          )}
        </Svg>
        <Display size={24} style={{ color: C.acid }}>
          {a.rate}%
        </Display>
      </View>
      <View style={{ flex: 1.15, gap: 1 }}>
        <View style={[styles.row, { gap: 2, alignItems: 'baseline' }]}>
          <Display size={32}>{a.done}</Display>
          <Display size={22} style={{ color: C.muted }}>
            {' '}
            / {a.n}
          </Display>
        </View>
        <Txt size={12} color={C.muted}>
          {s.challenges ? 'Checklist' : 'Tasks done'}
        </Txt>
      </View>
      <View style={{ width: 1, height: 42, backgroundColor: C.line }} />
      <View style={{ flex: 1, paddingLeft: 8, gap: 1 }}>
        <View style={[styles.row, { gap: 4 }]}>
          <Display size={32}>{count}</Display>
          <Flame size={19} color="#ff9557" fill="#ff955726" />
        </View>
        <Txt size={12} color={C.muted}>
          Day streak
        </Txt>
      </View>
    </Pressable>
  )
}

function Task({ item: x }: { item: Item }) {
  const { day, now, change, show } = useSummit()
  const locked = day > now || x.run?.archived || x.habit?.archived
  const workout = x.task?.startsWith('workout'),
    photo = x.task === 'photo'
  const toggle = () => change(x.key, day, 'toggle')
  const open = () => {
    if (photo && x.run) return show({ type: 'photo', photoId: x.run.id + ':' + day })
    if (locked) return
    if (x.count || workout) return show({ type: x.count ? 'entry' : 'timer', key: x.key, date: day })
    toggle()
  }
  const color = badges[x.icon][1]
  return (
    <View style={[styles.row, css.task]}>
      <Pressable
        onPress={open}
        disabled={locked && !photo}
        accessibilityRole="button"
        accessibilityLabel={x.title + (workout ? ', workout timer' : x.count ? ', set amount' : '')}
        style={[styles.row, { flex: 1, paddingVertical: 5 }]}
      >
        <Art icon={x.icon} size={40} />
        <View style={{ flex: 1, gap: 4 }}>
          <Txt
            bold
            size={16}
            color={x.done ? C.muted : C.text}
            style={{ textDecorationLine: x.done ? 'line-through' : 'none' }}
          >
            {x.title}
          </Txt>
          <Txt size={12.5} color={x.count && !x.done ? color : C.muted}>
            {x.count
              ? fmt(x.value) + ' / ' + fmt(x.target) + ' ' + x.unit
              : x.rest
                ? 'Weekly rest day'
                : x.sub}
          </Txt>
          {x.count && (
            <View style={{ marginTop: 3 }}>
              <Bar rate={pct(x.value, x.target)} color={x.done ? C.acid : color} />
            </View>
          )}
        </View>
      </Pressable>
      {x.count && !locked ? (
        <View style={[styles.row, { gap: 4 }]}>
          {(['minus', 'plus'] as const).map((action) => {
            const plus = action === 'plus',
              I = plus ? Plus : Minus
            return (
              <Pressable
                key={action}
                accessibilityRole="button"
                accessibilityLabel={
                  (plus ? 'Add ' : 'Subtract ') + fmt(x.step) + ' ' + x.unit + ' ' + x.title
                }
                style={[css.step, { backgroundColor: plus ? color + '22' : C.soft }]}
                onPress={() => change(x.key, day, action)}
                disabled={!plus && !x.value}
              >
                <I size={20} color={plus ? color : x.value ? C.text : '#666970'} />
              </Pressable>
            )
          })}
        </View>
      ) : (
        <>
          {workout && !locked && !x.done && (
            <Pressable
              style={css.direction}
              onPress={open}
              accessibilityRole="button"
              accessibilityLabel={'Time ' + x.title}
            >
              <Timer color={C.muted} size={20} />
            </Pressable>
          )}
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: x.done, disabled: !!locked }}
            accessibilityLabel={x.title}
            style={css.direction}
            onPress={toggle}
            disabled={locked}
          >
            <View style={[css.check, x.done && { backgroundColor: C.acid, borderColor: C.acid }]}>
              {x.done && <Check size={16} color={C.bg} strokeWidth={3} />}
            </View>
          </Pressable>
        </>
      )}
    </View>
  )
}

export function Today() {
  const { s, day, now, show, go } = useSummit(),
    [filter, set] = useState(0)
  const list = historyItems(s, day),
    rows = list.filter((t) => !filter || t.done === (filter === 2)),
    goals = s.habits.filter((h) => h.kind === 'total' && !h.archived)
  const note = s.journal[day]
  return (
    <>
      {s.profile && day === now ? (
        <Txt size={19} bold>
          Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}
          , {s.profile}.
        </Txt>
      ) : null}
      <Hero />
      <Week />
      <PlannerCard />
      <RestStrip />
      <PlanPanel mode="today" />
      <Progress />
      {day > now && (
        <Txt size={14} color={C.muted}>
          Previewing a future day. Check-ins open on {label(day)}.
        </Txt>
      )}
      <View style={styles.line}>
        <Txt bold size={20}>
          Checklist
        </Txt>
        <View style={css.filters}>
          {['All', 'To do', 'Done'].map((name, i) => (
            <Pressable
              key={name}
              accessibilityRole="tab"
              hitSlop={{ top: 6, bottom: 6 }}
              accessibilityState={{ selected: i === filter }}
              style={[css.filter, i === filter && { backgroundColor: '#34373b' }]}
              onPress={() => set(i)}
            >
              <Txt size={12} bold color={i === filter ? C.text : C.muted}>
                {name}
              </Txt>
            </Pressable>
          ))}
        </View>
      </View>
      <Card style={{ paddingVertical: 1, paddingHorizontal: 12, gap: 0 }}>
        {rows.length ? (
          rows.map((x, i) => (
            <View key={x.key} style={i ? { borderTopColor: C.line, borderTopWidth: 1 } : undefined}>
              {x.run?.archived && rows[i - 1]?.run?.id !== x.run.id && (
                <Txt size={13} bold color={C.muted} style={{ paddingTop: 12 }}>
                  {definition(x.run).name} · Archived · Read only
                </Txt>
              )}
              <Task item={x} />
            </View>
          ))
        ) : (
          <View style={{ gap: 10, padding: 16 }}>
            <Txt color={C.muted}>
              {!list.length
                ? 'No tasks scheduled.'
                : filter === 1
                  ? 'Everything is checked off.'
                  : 'No completed tasks yet.'}
            </Txt>
            <Button
              variant="secondary"
              title={list.length ? 'Show all tasks' : 'Manage habits and challenges'}
              onPress={() => (list.length ? set(0) : go('Goals'))}
            />
          </View>
        )}
      </Card>
      {day <= now && (
        <Pressable
          style={[styles.card, styles.row]}
          accessibilityRole="button"
          onPress={() => show({ type: 'reflection', date: day })}
        >
          <PenLine color={C.acid} size={21} />
          <View style={{ flex: 1, gap: 3 }}>
            <Txt bold>Daily reflection</Txt>
            <Txt numberOfLines={2} size={14} color={C.muted}>
              {note?.note ||
                (note?.rating ? note.rating + '/10' : note?.mood ? 'Mood recorded' : 'What stood out today?')}
            </Txt>
          </View>
          <ChevronRight color={C.muted} size={18} />
        </Pressable>
      )}
      <View style={styles.line}>
        <Txt size={20} bold>
          Personal goals
        </Txt>
        <Button title="View all" variant="link" onPress={() => go('Goals')} />
      </View>
      {goals.length ? (
        <Card>
          {goals.slice(0, 3).map((h) => (
            <GoalLine key={h.id} h={h} />
          ))}
        </Card>
      ) : (
        <Card>
          <Txt color={C.muted} size={14}>
            Set a target for 2027. Pages, workouts and other check-ins can count toward it automatically.
          </Txt>
          <Button
            title="Add a goal"
            variant="secondary"
            onPress={() => show({ type: 'habit', kind: 'total' })}
          />
        </Card>
      )}
    </>
  )
}

export function Entry({ task, date }: { task: string; date: string }) {
  const { s, show, change, now } = useSummit(),
    item = items(s, date).find((x) => x.key === task)
  const [value, set] = useState(() => String(item?.value || ''))
  if (!item || date > now || item.habit?.archived || item.run?.archived)
    return <Txt>This entry is no longer available.</Txt>
  const input = value.trim().replace(',', '.'),
    amount = Number(input),
    valid = /^(?:\d+\.?\d{0,3}|\.\d{1,3})$/.test(input) && amount <= 1e12
  return (
    <>
      <Card>
        <View style={styles.row}>
          <Art icon={item.icon} />
          <View style={{ flex: 1, gap: 3 }}>
            <Txt bold size={18}>
              {item.title}
            </Txt>
            <Txt size={14} color={C.muted}>
              {fullDate(date)}
            </Txt>
          </View>
        </View>
        <Txt size={14} color={C.muted}>
          Target · {fmt(item.target)} {item.unit}
        </Txt>
        <Field
          label={'Total for the day' + (item.unit ? ' (' + item.unit + ')' : '')}
          keyboardType="decimal-pad"
          value={value}
          onChangeText={set}
          placeholder="0"
          selectTextOnFocus
          maxLength={18}
        />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {[1, 2, 4].map((n) => (
            <View key={n} style={{ flexGrow: 1 }}>
              <Button
                variant="secondary"
                title={'+' + fmt(n * item.step)}
                onPress={() => set(String(+((valid ? amount : 0) + n * item.step).toFixed(3)))}
              />
            </View>
          ))}
        </View>
        <Button
          title="Save total"
          disabled={!valid}
          onPress={() => {
            if (change(task, date, amount)) show(null)
          }}
        />
      </Card>
      {item.habit && (
        <Button
          title="Edit this habit"
          variant="link"
          onPress={() => show({ type: 'habit', id: item.habit?.id })}
        />
      )}
    </>
  )
}

const duration = 45 * 60 * 1000
type Session = { end: number; left: number }
function readSession(key: string): Session {
  try {
    const t = JSON.parse(device().get(key) || '{}')
    if (Number.isFinite(t.end) && t.left >= 0 && t.left <= duration) return t
  } catch {}
  return { end: 0, left: duration }
}

export function Workout({ task, date }: { task: string; date: string }) {
  const { s, now, show, change } = useSummit(),
    item = items(s, date).find((x) => x.key === task)
  const id = 'workout-' + date + '-' + task
  const [session, set] = useState(() => readSession(id)),
    [time, tick] = useState(Date.now)
  const ms = session.end ? Math.max(0, Math.min(duration, session.end - time)) : session.left
  const running = !!session.end && ms > 0
  const secs = Math.ceil(ms / 1000)
  useEffect(() => {
    if (!running) return
    const iv = setInterval(() => tick(Date.now()), 250)
    return () => clearInterval(iv)
  }, [running])
  function store(next: Session) {
    try {
      device().set(id, JSON.stringify(next))
      set(next)
      tick(Date.now())
    } catch {
      Alert.alert('Couldn’t save the timer', 'Check the available space on your phone.')
    }
  }
  if (!item || date > now || item.run?.archived) return <Txt>This workout is no longer available.</Txt>
  function finish(rest = false) {
    if (date > localDay(s.rollover)) return
    if (!change(task, date, rest ? 1 : 'toggle', rest)) return
    store({ end: 0, left: duration })
    show(null)
  }
  return (
    <>
      <View style={styles.row}>
        <Art icon={item.icon} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold size={19}>
            {item.title}
          </Txt>
          <Txt color={C.muted} size={14}>
            {fullDate(date)}
          </Txt>
        </View>
      </View>
      <Card style={{ gap: 16 }}>
        <Txt color={C.muted} style={{ textAlign: 'center' }}>
          {item.sub}
        </Txt>
        <Display size={90} style={{ textAlign: 'center', color: C.acid }}>
          {String(Math.floor(secs / 60)).padStart(2, '0')}:{String(secs % 60).padStart(2, '0')}
        </Display>
        <Bar rate={pct(duration - ms, duration)} />
        {date === now && ms > 0 && (
          <Button
            title={running ? 'Pause' : ms === duration ? 'Start 45 minutes' : 'Resume'}
            onPress={() =>
              store(
                running
                  ? { end: 0, left: Math.max(0, session.end - Date.now()) }
                  : { end: Date.now() + ms, left: ms },
              )
            }
          />
        )}
        {ms === 0 && (
          <Txt bold color={C.acid}>
            Time’s up. Confirm your workout below.
          </Txt>
        )}
        {ms !== duration && (
          <Button title="Reset timer" variant="secondary" onPress={() => store({ end: 0, left: duration })} />
        )}
        {date === now && (
          <Txt size={13} color={C.muted}>
            The timer keeps counting when you leave. Reopen this workout to check the time and log it.
          </Txt>
        )}
      </Card>
      <Button
        variant={ms === 0 ? 'primary' : 'secondary'}
        title={item.done ? 'Undo check-in' : 'Log completed workout'}
        onPress={() => finish()}
      />
      {item.canRest && !item.done && (
        <Button variant="link" title="Use weekly rest day" onPress={() => finish(true)} />
      )}
    </>
  )
}

const css = StyleSheet.create({
  hero: {
    borderWidth: 1,
    borderRadius: 21,
    borderColor: '#333537',
    backgroundColor: C.panel,
    overflow: 'hidden',
  },
  heroInset: { justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 20, minHeight: 159 },
  heroMore: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#0c0d0fB0',
    borderColor: '#FFFFFF40',
    borderWidth: 1,
    height: 32,
    width: 32,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  direction: { minHeight: 44, minWidth: 40, justifyContent: 'center', alignItems: 'center' },
  weekday: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 15,
    backgroundColor: C.panel,
    paddingVertical: 8,
    minHeight: 64,
  },
  ring: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  filters: { flexDirection: 'row', padding: 3, borderRadius: 13, backgroundColor: C.panel },
  filter: { minHeight: 32, borderRadius: 10, justifyContent: 'center', paddingHorizontal: 10 },
  task: { gap: 2, paddingVertical: 10, minHeight: 78 },
  step: { width: 42, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 13 },
  check: {
    width: 25,
    height: 25,
    borderRadius: 13,
    borderWidth: 1.7,
    borderColor: '#5a5e66',
    alignItems: 'center',
    justifyContent: 'center',
  },
})
