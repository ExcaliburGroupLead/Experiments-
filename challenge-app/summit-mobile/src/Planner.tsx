import { useState, type ReactNode } from 'react'
import { Keyboard, Pressable, View } from 'react-native'
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ListChecks,
  Plus,
  Star,
  Timer,
} from 'lucide-react-native'
import { addDays } from '../lib/dates'
import { fullDate, label, uid } from '../lib/model'
import { focusMinutes, parseQuick, putTask, tasksFor, type DayTask } from '../lib/core/planner'
import { cadenceLabels } from '../lib/core/series'
import { Button, C, Card, DayField, Field, styles, Txt, useSummit } from './ui'
import { ActiveFocus, FocusSetup, TimerLabel } from './PlannerFocus'
import { PlannerForm } from './PlannerForm'
import { CalendarExport } from './CalendarExport'
import { TaskReminder } from './TaskReminder'
import { Choice, hours, S, Tick, Tool, usePlanner } from './PlannerUI'

function dayName(day: string, now: string) {
  if (day === now) return 'Today'
  if (day === addDays(now, 1)) return 'Tomorrow'
  return day.slice(0, 4) === now.slice(0, 4) ? label(day) : fullDate(day)
}
function summary(tasks: DayTask[], minutes: number) {
  return [
    tasks.length ? tasks.filter((t) => t.done).length + ' / ' + tasks.length + ' done' : '',
    minutes ? minutes + ' min focused' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

export function PlannerCard() {
  const { pilot, day, now, show, s } = useSummit()
  if (!pilot) return null
  const p = s.planner
  const tasks = p ? tasksFor(p, day) : []
  const next = tasks.find((t) => t.main && !t.done) ?? tasks.find((t) => !t.done)
  const pending = day === now ? p?.tasks.filter((t) => !t.done && t.day < now).length : 0
  const minutes = p?.sessions.reduce((sum, x) => (x.day === day ? sum + x.minutes : sum), 0) ?? 0
  const active = p?.timer
  const title = active ? p?.tasks.find((t) => t.id === active.taskId)?.title : next?.title
  const Icon = active ? Timer : next?.main ? Star : ListChecks
  const detail = [summary(tasks, minutes), pending ? pending + ' overdue' : ''].filter(Boolean).join(' · ')
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={['Daily plan', title, detail, active ? 'Open focus timer' : '']
        .filter(Boolean)
        .join(', ')}
      style={({ pressed }) => [
        styles.card,
        styles.row,
        { paddingVertical: 13, paddingHorizontal: 13 },
        pressed && S.pressed,
      ]}
      onPress={() => show({ type: 'planner', day: active?.day ?? day })}
    >
      <View style={[styles.circle, { backgroundColor: C.acid + '17' }]}>
        <Icon size={21} color={C.acid} />
      </View>
      <View style={[S.flex, S.tight]}>
        {active ? (
          <TimerLabel timer={active} />
        ) : (
          title && (
            <Txt size={12} color={C.acid} bold style={S.eyebrow}>
              {next?.main ? 'MAIN TASK' : 'UP NEXT'}
            </Txt>
          )
        )}
        <Txt bold numberOfLines={2}>
          {title ?? 'Daily plan'}
        </Txt>
        {!active && (
          <Txt color={C.muted} size={13}>
            {detail || 'Add a task or plan a focus session'}
          </Txt>
        )}
      </View>
      <ChevronRight color={C.muted} size={19} />
    </Pressable>
  )
}

type RowProps = { task: DayTask; edit: () => void; focus: () => void; dated?: boolean }
function TaskRow({ task: t, edit, focus, dated }: RowProps) {
  const { now, s } = useSummit()
  const { plan, commit } = usePlanner()
  const [expanded, expand] = useState(false)
  const timed = !!t.time && !t.done && t.day >= now
  const details = !!t.subtasks.length || timed
  const minutes = focusMinutes(plan, t.id)
  const goal = s.habits.find((h) => h.id === t.goalId)
  const active = t.id === plan.timer?.taskId
  const canStart = !t.done && t.day === now && !plan.timer
  const metadata = [
    dated && dayName(t.day, now),
    t.time && hours(t.time),
    t.series && cadenceLabels[t.series.cadence],
    t.priority === 'high' ? 'High priority' : t.priority === 'low' ? 'Low priority' : '',
    t.tag && '#' + t.tag,
    minutes > 0 && minutes + ' min',
  ]
    .filter(Boolean)
    .join(' · ')
  function change(editTask: (x: DayTask) => DayTask) {
    commit((p) => {
      const latest = p.tasks.find((x) => x.id === t.id)
      return latest ? putTask(p, editTask(latest), now) : p
    })
  }
  return (
    <Card style={{ gap: 6, paddingVertical: 12, borderColor: t.main && !t.done ? C.acid + '55' : C.line }}>
      {t.main && (
        <View style={styles.row}>
          <Star size={14} color={C.acid} />
          <Txt size={12} color={C.acid} bold style={S.eyebrow}>
            MAIN TASK
          </Txt>
        </View>
      )}
      <View style={[styles.row, S.edge]}>
        <Tick
          checked={t.done}
          text={t.title}
          disabled={t.day > now || active}
          onPress={() => change((x) => ({ ...x, done: !x.done }))}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={'Edit ' + t.title}
          accessibilityHint={metadata || undefined}
          onPress={edit}
          style={({ pressed }) => [
            S.flex,
            S.tight,
            { minHeight: 44, justifyContent: 'center' },
            pressed && S.pressed,
          ]}
        >
          <Txt bold style={t.done ? S.done : undefined}>
            {t.title}
          </Txt>
          {!!metadata && (
            <Txt size={13} color={C.muted}>
              {metadata}
            </Txt>
          )}
          {!!goal && (
            <Txt size={13} color="#B59AFE">
              {goal.title}
            </Txt>
          )}
        </Pressable>
        {active || canStart ? (
          <Tool label={(active ? 'Open timer for ' : 'Focus on ') + t.title} icon={Timer} onPress={focus} />
        ) : (
          <Tool label={'Task details for ' + t.title} icon={ChevronRight} quiet onPress={edit} />
        )}
      </View>
      {(details || (t.day < now && !t.done && !active)) && (
        <View style={S.wrap}>
          {details && (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              style={[styles.row, { minHeight: 44, paddingRight: 6 }]}
              onPress={() => expand(!expanded)}
            >
              {!!t.subtasks.length && (
                <Txt size={14} color={C.muted}>
                  {t.subtasks.filter((x) => x.done).length} / {t.subtasks.length} steps
                </Txt>
              )}
              {!!t.subtasks.length && timed && (
                <Txt size={14} color={C.muted}>
                  ·
                </Txt>
              )}
              {timed && (
                <Txt size={14} color={C.muted}>
                  Reminders
                </Txt>
              )}
              {expanded ? <ChevronUp color={C.muted} size={16} /> : <ChevronDown color={C.muted} size={16} />}
            </Pressable>
          )}
          {t.day < now && !t.done && !active && (
            <Button
              variant="link"
              title="Move to today"
              onPress={() => change((x) => ({ ...x, day: now, main: false }))}
            />
          )}
        </View>
      )}
      {expanded &&
        t.subtasks.map((item) => (
          <View key={item.id} style={[styles.row, S.edge]}>
            <Tick
              text={item.title}
              checked={item.done}
              disabled={t.day > now}
              onPress={() =>
                change((x) => ({
                  ...x,
                  subtasks: x.subtasks.map((a) => (a.id === item.id ? { ...a, done: !a.done } : a)),
                }))
              }
            />
            <Txt size={14} style={[S.flex, item.done && S.done]}>
              {item.title}
            </Txt>
          </View>
        ))}
      {expanded && timed && (
        <View style={S.divider}>
          <TaskReminder task={t} />
          <CalendarExport task={t} />
        </View>
      )}
    </Card>
  )
}

// A daily series can add a year of rows. Mount only the first page on open.
function TaskPage<T>({ items, children }: { items: T[]; children: (item: T) => ReactNode }) {
  const [limit, show] = useState(20)
  return (
    <>
      {items.slice(0, limit).map(children)}
      {limit < items.length && (
        <Button
          variant="secondary"
          title={'Show more · ' + (items.length - limit) + ' remaining'}
          onPress={() => show((count) => count + 20)}
        />
      )}
    </>
  )
}

function Upcoming({ tasks, now, jump }: { tasks: DayTask[]; now: string; jump: (date: string) => void }) {
  const [open, setOpen] = useState(false)
  const byDate = new Map<string, DayTask[]>()
  for (const task of tasks) {
    if (task.done || task.day <= now) continue
    const group = byDate.get(task.day)
    if (group) group.push(task)
    else byDate.set(task.day, [task])
  }
  if (!byDate.size) return null
  return (
    <View style={S.divider}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={[styles.line, { minHeight: 44 }]}
      >
        <Txt bold>Upcoming</Txt>
        {open ? <ChevronUp size={19} color={C.muted} /> : <ChevronDown size={19} color={C.muted} />}
      </Pressable>
      {open && (
        <TaskPage items={[...byDate.keys()].sort()}>
          {(day) => {
            const group = byDate.get(day)!
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                style={[styles.row, { minHeight: 56 }]}
                onPress={() => jump(day)}
              >
                <View style={[S.flex, S.tight]}>
                  <Txt bold color={C.acid} size={14}>
                    {dayName(day, now)}
                  </Txt>
                  <Txt numberOfLines={1}>{(group.find((t) => t.main) ?? group[0]).title}</Txt>
                </View>
                {group.length > 1 && (
                  <Txt size={14} color={C.muted}>
                    +{group.length - 1}
                  </Txt>
                )}
                <ChevronRight size={18} color={C.muted} />
              </Pressable>
            )
          }}
        </TaskPage>
      )}
    </View>
  )
}

type SheetProps = { goalId?: string; day?: string; top?: () => void }
export function PlannerSheet({ goalId, day, top }: SheetProps) {
  const { s, now, day: current, pilot, toast } = useSummit()
  const { plan, commit } = usePlanner()
  const goal = s.habits.find((g) => g.id === goalId && g.kind === 'total')
  const [date, setDate] = useState(day ?? (goalId ? now : current))
  const [text, type] = useState('')
  const [draft, edit] = useState<DayTask>()
  const [focus, open] = useState<string | undefined>(
    goalId || (day && day !== plan.timer?.day) ? undefined : plan.timer?.taskId,
  )
  const [overdue, expand] = useState(false)
  const [tag, filter] = useState('')
  if (!pilot) return null
  const timer = plan.timer
  const focused = plan.tasks.find((t) => t.id === focus)
  const tomorrow = addDays(now, 1)
  const showTomorrow = tomorrow <= '2199-12-31'
  function back() {
    Keyboard.dismiss()
    edit(undefined)
    open(undefined)
    top?.()
  }
  function jump(d: string) {
    filter('')
    setDate(d)
    expand(false)
    back()
  }
  function saved(d: string) {
    type('')
    jump(goal ? (day ?? now) : d)
  }
  if (draft) return <PlannerForm draft={draft} saved={saved} close={back} />
  if (focused && timer?.taskId === focused.id) return <ActiveFocus task={focused} timer={timer} back={back} />
  if (focused && !timer) return <FocusSetup task={focused} back={back} />
  const pending = plan.tasks.filter((t) => !t.done && t.day < now).sort((a, b) => a.day.localeCompare(b.day))
  const daily = goal
    ? plan.tasks.filter((t) => t.goalId === goal.id).sort((a, b) => a.day.localeCompare(b.day))
    : tasksFor(plan, date)
  const tags = [...new Set(daily.map((t) => t.tag).filter(Boolean))]
  const filterTag = tags.includes(tag) ? tag : ''
  const rows = filterTag ? daily.filter((t) => t.tag === filterTag) : daily
  const milestones = goal && new Set(daily.map((t) => t.id))
  const minutes = plan.sessions.reduce(
    (sum, x) => sum + ((milestones ? milestones.has(x.taskId) : x.day === date) ? x.minutes : 0),
    0,
  )
  function row(t: DayTask, dated = false) {
    return (
      <TaskRow
        key={t.id}
        task={t}
        dated={dated}
        edit={() => {
          edit(t)
          top?.()
        }}
        focus={() => {
          open(t.id)
          top?.()
        }}
      />
    )
  }
  const preview = parseQuick(text, date, now)
  const tooLong = preview.title.length > 120
  function add(advanced = false) {
    if (tooLong || (!advanced && !preview.title)) return
    const next: DayTask = {
      id: uid(),
      title: preview.title,
      day: preview.day,
      time: preview.time,
      priority: 'normal',
      main: false,
      tag: '',
      done: false,
      subtasks: [],
      goalId: goal?.id,
    }
    if (advanced) {
      Keyboard.dismiss()
      edit(next)
      top?.()
      return
    }
    if (commit((p) => putTask(p, next, now))) {
      saved(next.day)
      toast('Added · ' + dayName(next.day, now))
    }
  }
  return (
    <>
      {goal ? (
        <View style={S.tight}>
          <Txt size={12} color={C.acid} bold style={S.eyebrow}>
            MILESTONES
          </Txt>
          <Txt bold size={23}>
            {goal.title}
          </Txt>
          <Txt size={14} color={C.muted}>
            {goal.milestoneGoal
              ? 'Each completed task advances this goal.'
              : 'Across all dates · Track steps separately from the numeric target.'}
          </Txt>
        </View>
      ) : (
        <>
          <View style={S.wrap}>
            <Choice text="Today" selected={date === now} onPress={() => jump(now)} />
            {showTomorrow && (
              <Choice text="Tomorrow" selected={date === tomorrow} onPress={() => jump(tomorrow)} />
            )}
          </View>
          <DayField label="Plan for" value={date} onChange={jump} />
        </>
      )}
      {timer && (
        <Pressable
          style={[styles.card, styles.row]}
          accessibilityRole="button"
          accessibilityLabel="Open active focus session"
          onPress={() => {
            open(timer.taskId)
            top?.()
          }}
        >
          <Timer size={21} color={C.acid} />
          <View style={[S.tight, S.flex]}>
            <TimerLabel timer={timer} />
            <Txt bold>{plan.tasks.find((t) => t.id === timer.taskId)?.title}</Txt>
          </View>
          <ChevronRight size={19} color={C.muted} />
        </Pressable>
      )}
      <Card style={{ gap: 6 }}>
        <View style={[styles.row, { alignItems: 'flex-end' }]}>
          <View style={S.flex}>
            <Field
              label={goal ? 'New milestone' : 'New task'}
              value={text}
              onChangeText={type}
              maxLength={160}
              placeholder="Call Sam at 3pm"
              returnKeyType="done"
              onSubmitEditing={() => add()}
            />
          </View>
          <Tool
            icon={Plus}
            label={goal ? 'Add milestone' : 'Add task'}
            active
            disabled={!preview.title || tooLong}
            onPress={() => add()}
          />
        </View>
        {tooLong ? (
          <Txt color={C.red} size={14}>
            Keep the title to 120 characters or fewer.
          </Txt>
        ) : text.trim() ? (
          <Txt size={14} color={C.muted}>
            {preview.title || 'Add a name'} · {fullDate(preview.day)}
            {preview.time ? ' · ' + hours(preview.time) : ''}
          </Txt>
        ) : (
          <Txt size={13} color={C.muted}>
            Try “Read tomorrow at 7pm” or choose the details below.
          </Txt>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={tooLong}
          onPress={() => add(true)}
          style={({ pressed }) => [styles.line, { minHeight: 44 }, pressed && S.pressed]}
        >
          <Txt bold size={14} color={tooLong ? C.muted : C.acid} style={S.flex}>
            Set priority, repeats and steps
          </Txt>
          <ArrowRight size={17} color={C.acid} />
        </Pressable>
        {s.version === 3 && (
          <Txt color={C.muted} size={13}>
            {process.env.EXPO_PUBLIC_SUMMIT_SANDBOX === '1'
              ? 'Your first task saves a recovery copy and upgrades this preview to v4.'
              : 'Your first task saves a recovery copy and upgrades local storage. Use this build or newer to reopen it.'}
          </Txt>
        )}
      </Card>
      {!goal && date === now && pending.length > 0 && (
        <>
          <Pressable
            style={[styles.line, { minHeight: 44 }]}
            accessibilityRole="button"
            accessibilityState={{ expanded: overdue }}
            onPress={() => expand(!overdue)}
          >
            <Txt bold color={C.red}>
              {pending.length} overdue
            </Txt>
            {overdue ? <ChevronUp size={19} color={C.muted} /> : <ChevronDown size={19} color={C.muted} />}
          </Pressable>
          {overdue && <TaskPage items={pending}>{(t) => row(t, true)}</TaskPage>}
        </>
      )}
      <View style={[S.wrap, { justifyContent: 'space-between' }]}>
        <Txt bold size={19}>
          {goal ? 'All milestones' : dayName(date, now)}
        </Txt>
        <Txt color={C.muted} size={14}>
          {summary(daily, minutes)}
        </Txt>
      </View>
      {tags.length > 0 && (
        <View style={S.wrap}>
          <Choice text="All" selected={!filterTag} onPress={() => filter('')} />
          {tags.map((t) => (
            <Choice text={'#' + t} key={t} selected={t === filterTag} onPress={() => filter(t)} />
          ))}
        </View>
      )}
      <TaskPage key={date + ':' + filterTag} items={rows}>
        {(t) => row(t, !!goal)}
      </TaskPage>
      {!rows.length && (
        <Txt color={C.muted} size={15}>
          {goal ? 'Give the goal a first milestone.' : 'Your plan is clear. Add a task to get started.'}
        </Txt>
      )}
      {!!rows.length && (
        <Txt color={C.muted} size={14}>
          {date > now && !goal
            ? 'Check-ins and timers open on the task date.'
            : 'Tap a task to edit it. Check off steps and the task independently.'}
        </Txt>
      )}
      {!goal && date === now && <Upcoming tasks={plan.tasks} now={now} jump={jump} />}
    </>
  )
}
