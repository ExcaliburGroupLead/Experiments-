import { useState } from 'react'
import { Alert, Keyboard, Pressable, StyleSheet, View } from 'react-native'
import { ChevronDown, ChevronRight, ChevronUp, LockKeyhole } from 'lucide-react-native'
import { addDays } from '../lib/dates'
import { fullDate, label, uid, week, type IconName } from '../lib/model'
import {
  clonePlan,
  freezePlan,
  planError,
  template,
  type Attempt,
  type Plan,
  type Schedule,
  type Task,
} from '../lib/core/plan'
import { due } from '../lib/core/score'
import { Art, Button, C, Card, DayField, Display, Field, Txt, styles } from './ui'

type BuilderProps = {
  draft?: Plan
  onStart: (attempt: Attempt) => void
  onCancel: () => void
  now: string
  cutoff: number
  onStep?: () => void
}

// A decimal can be half-typed. Keep that text intact until review.
type EditTask = Omit<Task, 'target'> & { target: string }
type EditPlan = Omit<Plan, 'days' | 'tasks'> & { days: string; tasks: EditTask[] }
const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const presets: [string, IconName, string][] = [
  ['walk28', 'outside', 'Walk 30 minutes on any three days each week.'],
  ['read30', 'book', 'Read ten pages every day.'],
  ['focus14', 'mind', 'Focus for 25 minutes on weekdays.'],
  ['hard75', 'move', 'Modified · Six daily tasks. Check off your photo manually.'],
  ['soft75', 'water', 'Modified · Four daily tasks without the weekly rest allowance.'],
]
const missRule = {
  restart: 'A confirmed miss requires a fresh attempt to finish. Nothing restarts automatically.',
  continue: 'Keep going after a miss. It stays visible in your results.',
}

function newTask(): EditTask {
  return {
    id: uid(),
    title: '',
    metric: uid(),
    kind: 'check',
    unit: '',
    target: '1',
    required: true,
    schedule: { kind: 'daily' },
  }
}

function edit(plan: Plan): EditPlan {
  return {
    ...plan,
    days: String(plan.days),
    tasks: plan.tasks.map((t) => ({ ...t, target: String(t.target) })),
  }
}

function repeatText(schedule: Schedule) {
  if (schedule.kind === 'daily') return 'Daily'
  if (schedule.kind === 'quota') return schedule.days + (schedule.days === 1 ? ' day' : ' days') + ' per week'
  return (
    week
      .filter((d) => schedule.days.includes(d))
      .map((d) => dayNames[d].slice(0, 3))
      .join(', ') || 'Choose days'
  )
}

function subtitle(t: EditTask | Task) {
  return [
    t.kind !== 'check' ? t.target + ' ' + t.unit : 'Check-in',
    repeatText(t.schedule),
    t.required ? '' : 'Optional',
  ]
    .filter(Boolean)
    .join(' · ')
}

function Step({ page }: { page: number }) {
  return (
    <View
      style={css.section}
      accessible
      accessibilityLabel={'Step ' + page + ' of 3. ' + ['Choose a plan', 'Set the rules', 'Review'][page - 1]}
    >
      <View style={css.row}>
        {[1, 2, 3].map((n) => (
          <View key={n} style={[css.flex, css.dash, { backgroundColor: n <= page ? C.acid : C.line }]} />
        ))}
      </View>
      <Txt size={12} bold color={C.acid}>
        {'0' + page + ' / 03    ' + ['CHOOSE A PLAN', 'SET THE RULES', 'REVIEW'][page - 1]}
      </Txt>
    </View>
  )
}

function Options<T extends string>({
  label,
  choices,
  value,
  choose,
}: {
  label: string
  choices: [T, string][]
  value: T
  choose: (v: T) => void
}) {
  return (
    <View style={css.section}>
      <Txt size={14} bold>
        {label}
      </Txt>
      <View style={css.row} accessibilityRole="radiogroup">
        {choices.map(([key, title]) => {
          const active = value === key
          return (
            <Pressable
              key={key}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={label + ', ' + title}
              style={({ pressed }) => [css.option, active && css.selected, pressed && css.pressed]}
              onPress={() => {
                if (!active) choose(key)
              }}
            >
              <Txt size={14} bold color={active ? C.acid : C.muted} style={css.center}>
                {title}
              </Txt>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

function SchedulePicker({ schedule, choose }: { schedule: Schedule; choose: (s: Schedule) => void }) {
  return (
    <>
      <Options<Schedule['kind']>
        label="Repeat"
        choices={[
          ['daily', 'Daily'],
          ['weekdays', 'Pick days'],
          ['quota', 'Weekly'],
        ]}
        value={schedule.kind}
        choose={(kind) =>
          choose(
            kind === 'daily'
              ? { kind }
              : kind === 'weekdays'
                ? { kind, days: week.slice(0, 5) }
                : { kind, days: 3 },
          )
        }
      />
      {schedule.kind === 'weekdays' && (
        <View style={css.row}>
          {week.map((d) => {
            const active = schedule.days.includes(d)
            return (
              <Pressable
                key={d}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: active }}
                accessibilityLabel={dayNames[d]}
                style={({ pressed }) => [css.option, active && css.selected, pressed && css.pressed]}
                onPress={() =>
                  choose({
                    kind: 'weekdays',
                    days: active ? schedule.days.filter((n) => n !== d) : [...schedule.days, d],
                  })
                }
              >
                <Txt bold size={14} color={active ? C.acid : C.muted}>
                  {dayNames[d][0]}
                </Txt>
              </Pressable>
            )
          })}
        </View>
      )}
      {schedule.kind === 'quota' && (
        <View style={css.section}>
          <Txt size={14} color={C.muted}>
            Choose how many different days count in each seven-day block, starting on Day 1.
          </Txt>
          <View style={css.row} accessibilityRole="radiogroup">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <Pressable
                key={n}
                accessibilityRole="radio"
                accessibilityState={{ checked: schedule.days === n }}
                accessibilityLabel={n + (n === 1 ? ' day' : ' days') + ' per week'}
                style={({ pressed }) => [
                  css.option,
                  schedule.days === n && css.selected,
                  pressed && css.pressed,
                ]}
                onPress={() => choose({ kind: 'quota', days: n })}
              >
                <Txt bold size={14} color={schedule.days === n ? C.acid : C.muted}>
                  {n}
                </Txt>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </>
  )
}

function TaskEditor({
  task,
  change,
  remove,
}: {
  task: EditTask
  change: (next: Partial<EditTask>) => void
  remove?: () => void
}) {
  return (
    <>
      <Field
        label="Task name"
        value={task.title}
        onChangeText={(title) => change({ title, metric: uid() })}
        maxLength={120}
        placeholder="Practice guitar"
      />
      <Options<EditTask['kind']>
        label="Track"
        choices={[
          ['check', 'Check-in'],
          ['count', 'Count'],
          ['duration', 'Minutes'],
        ]}
        value={task.kind}
        choose={(kind) =>
          change({
            kind,
            metric: uid(),
            unit: kind === 'check' ? '' : kind === 'count' ? 'times' : 'min',
            target: kind === 'duration' ? '5' : '1',
          })
        }
      />
      {task.kind !== 'check' && (
        <View style={styles.row}>
          <View style={css.flex}>
            <Field
              label={task.kind === 'duration' ? 'Minutes per day' : 'Daily target'}
              value={task.target}
              onChangeText={(target) => change({ target })}
              maxLength={17}
              selectTextOnFocus
              keyboardType="decimal-pad"
            />
          </View>
          {task.kind === 'count' && (
            <View style={css.flex}>
              <Field
                label="Unit"
                value={task.unit}
                onChangeText={(unit) => change({ unit, metric: uid() })}
                maxLength={24}
                selectTextOnFocus
                placeholder="pages"
                autoCapitalize="none"
              />
            </View>
          )}
        </View>
      )}
      <SchedulePicker schedule={task.schedule} choose={(schedule) => change({ schedule })} />
      <Options
        label="Completion"
        choices={[
          ['yes', 'Required'],
          ['no', 'Optional'],
        ]}
        value={task.required ? 'yes' : 'no'}
        choose={(choice) => change({ required: choice === 'yes' })}
      />
      {remove && (
        <Button
          title="Remove task"
          variant="danger"
          onPress={() =>
            Alert.alert('Remove task?', task.title.trim() || 'Untitled task', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Remove', style: 'destructive', onPress: remove },
            ])
          }
        />
      )}
    </>
  )
}

function buildAttempt(form: EditPlan, start: string, cutoff: number) {
  const days = Number(form.days)
  if (!form.title.trim()) throw Error('Give your challenge a name.')
  if (!/^\d+$/.test(form.days) || days < 1 || days > 365) throw Error('Choose a length from 1 to 365 days.')
  const tasks = form.tasks.map((t, i) => {
    const prompt = 'Task ' + (i + 1) + ' needs '
    if (!t.title.trim()) throw Error(prompt + 'a name.')
    if (t.kind === 'count' && !t.unit.trim()) throw Error(prompt + 'a unit, such as pages.')
    if (t.schedule.kind === 'weekdays' && !t.schedule.days.length) throw Error(prompt + 'at least one day.')
    const value = t.target.trim().replace(',', '.')
    if (!/^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(value) || !(+value > 0 && +value <= 1e12))
      throw Error(prompt + 'a positive target with up to three decimal places.')
    return { ...t, target: Number(value) }
  })
  return freezePlan(
    { ...form, days, tasks },
    start,
    uid(),
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    cutoff,
  )
}

function Review({
  attempt,
  onStart,
  back,
}: {
  attempt: Attempt
  onStart: BuilderProps['onStart']
  back: () => void
}) {
  const { start, lastDay, plan } = attempt
  const stamp = { month: 'short', day: 'numeric', year: 'numeric' } as const
  const first = label(start, start.slice(0, 4) === lastDay.slice(0, 4) ? undefined : stamp)
  const named = presets.some(([id]) => plan.id === id)
  const quota = plan.tasks.some((t) => t.schedule.kind === 'quota')
  const requiredQuota = plan.tasks.some((t) => t.schedule.kind === 'quota' && t.required)
  return (
    <>
      <Step page={3} />
      <Card>
        <Txt bold size={22}>
          {plan.title}
        </Txt>
        <View style={styles.row}>
          <Display size={54} style={{ color: C.acid }}>
            {plan.days}
          </Display>
          <View style={css.flex}>
            <Txt bold size={14}>
              {plan.days === 1 ? 'Day' : 'Days'} · {named ? 'Template' : 'Custom'}
            </Txt>
            <Txt size={14} color={C.muted}>
              {start === lastDay ? fullDate(start) : first + ' – ' + label(lastDay, stamp)}
            </Txt>
          </View>
        </View>
        {plan.tasks.map((task, i) => (
          <View key={task.id} style={[styles.row, css.divider]}>
            <Txt color={C.acid} bold size={13}>
              {String(i + 1).padStart(2, '0')}
            </Txt>
            <View style={css.flex}>
              <Txt bold>{task.title}</Txt>
              <Txt size={14} color={C.muted}>
                {subtitle(task)}
              </Txt>
            </View>
          </View>
        ))}
      </Card>
      <Card>
        <Txt bold size={18}>
          {plan.days >= 7 ? 'First seven days' : 'Your schedule'}
        </Txt>
        {Array.from({ length: Math.min(7, plan.days) }, (_, i) => {
          const date = addDays(start, i)
          const ids = due(attempt, date)
          const scheduled = plan.tasks.filter((t) => ids.includes(t.id) && t.schedule.kind !== 'quota')
          const count = scheduled.filter((t) => t.required).length
          const optional = scheduled.length - count
          const summary =
            [count && count + ' required', optional && optional + ' optional'].filter(Boolean).join(' · ') ||
            (requiredQuota ? 'Weekly choice' : quota ? 'Optional only' : 'Off')
          return (
            <View key={date} style={styles.line}>
              <Txt size={14} style={css.flex}>
                {label(date, { weekday: 'short', day: 'numeric', month: 'short' })}
              </Txt>
              <Txt bold size={14} style={css.right} color={count || requiredQuota ? C.acid : C.muted}>
                {summary}
              </Txt>
            </View>
          )
        })}
        {quota && (
          <Txt size={14} color={C.muted}>
            Pick any days for weekly tasks. Multiple sessions on one date count as one day.
          </Txt>
        )}
        <Txt size={14} style={css.divider}>
          {missRule[plan.miss]}
        </Txt>
      </Card>
      <View style={[styles.row, { alignItems: 'flex-start' }]}>
        <LockKeyhole size={17} color={C.muted} />
        <Txt size={14} style={css.flex} color={C.muted}>
          {process.env.EXPO_PUBLIC_SUMMIT_SANDBOX === '1'
            ? 'This preview saves separately on your device. Your usual Summit records stay untouched.'
            : 'Private on this device. Your first new challenge upgrades local storage after saving a recovery copy. Use this preview or newer to reopen it.'}
        </Txt>
      </View>
      <Button title="Start challenge" onPress={() => onStart(attempt)} />
      <Button title="Edit rules" variant="secondary" onPress={back} />
    </>
  )
}

export function PlanBuilder({ draft, onStart, onCancel, now, cutoff, onStep }: BuilderProps) {
  const [form, setForm] = useState<EditPlan | undefined>(() =>
    draft ? edit(clonePlan(draft, uid())) : undefined,
  )
  const [start, setStart] = useState(now)
  const [opened, expand] = useState('')
  const [error, fail] = useState('')
  const [attempt, setAttempt] = useState<Attempt>()
  function step() {
    Keyboard.dismiss()
    fail('')
    onStep?.()
  }
  function choose(id?: string) {
    if (id) {
      const p = template(id)
      setForm(edit(id === 'hard75' || id === 'soft75' ? clonePlan(p, uid()) : p))
      expand('')
    } else {
      const t = newTask()
      setForm({ id: uid(), edition: 1, title: '', days: '14', miss: 'continue', tasks: [t] })
      expand(t.id)
    }
    setStart(now)
    step()
  }
  if (attempt)
    return (
      <Review
        attempt={attempt}
        onStart={onStart}
        back={() => {
          setAttempt(undefined)
          step()
        }}
      />
    )
  if (!form)
    return (
      <>
        <Step page={1} />
        <Button title="Start from scratch" onPress={() => choose()} />
        {presets.map(([id, icon, description], index) => {
          const p = template(id)
          return (
            <View key={id} style={css.section}>
              {index === 0 && (
                <Txt bold size={17}>
                  Ready to try
                </Txt>
              )}
              {index === 3 && (
                <Txt bold size={17}>
                  Adapt a 75-day plan
                </Txt>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={() => choose(id)}
                style={({ pressed }) => [styles.card, styles.row, pressed && css.pressed]}
              >
                <Art icon={icon} />
                <View style={[css.flex, { gap: 4 }]}>
                  <Txt bold size={18}>
                    {p.title}
                  </Txt>
                  <Txt size={14} color={C.muted}>
                    {description}
                  </Txt>
                </View>
                <ChevronRight size={18} color={C.muted} />
              </Pressable>
            </View>
          )
        })}
        <Button title="Cancel" variant="link" onPress={onCancel} />
      </>
    )
  const named = presets.some(([id]) => id === form.id)
  const patch = (change: Partial<EditPlan>) => {
    fail('')
    // Editing a preset forks a new edition. Date-only changes keep the preset identity.
    const base = named ? edit(clonePlan(template(form.id), uid())) : form
    setForm({ ...base, ...change })
  }
  const review = () => {
    try {
      setAttempt(buildAttempt(form, start, cutoff))
      step()
    } catch (err) {
      fail(planError(err))
    }
  }
  return (
    <>
      <Step page={2} />
      <Field
        label="Challenge name"
        value={form.title}
        maxLength={120}
        placeholder="Two weeks of guitar"
        onChangeText={(title) => patch({ title })}
      />
      <DayField
        label="Day 1"
        value={start}
        onChange={(d) => {
          setStart(d)
          fail('')
        }}
      />
      <Field
        label="Length in days"
        value={form.days}
        onChangeText={(days) => patch({ days })}
        selectTextOnFocus
        keyboardType="number-pad"
        maxLength={3}
        placeholder="1–365"
      />
      <View style={styles.line}>
        <Txt bold size={18}>
          Tasks
        </Txt>
        <Txt color={C.muted} size={14}>
          {form.tasks.length} / 12
        </Txt>
      </View>
      {form.tasks.map((t, i) => {
        const active = opened === t.id
        const Icon = active ? ChevronUp : ChevronDown
        return (
          <Card key={t.id} style={{ paddingVertical: 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: active }}
              onPress={() => expand(active ? '' : t.id)}
              style={[styles.row, { minHeight: 44 }]}
            >
              <Txt bold color={C.acid} size={14}>
                {String(i + 1).padStart(2, '0')}
              </Txt>
              <View style={css.flex}>
                <Txt bold>{t.title.trim() || 'New task'}</Txt>
                {!active && (
                  <Txt size={14} color={C.muted}>
                    {subtitle(t)}
                  </Txt>
                )}
              </View>
              <Icon size={18} color={C.muted} />
            </Pressable>
            {active && (
              <TaskEditor
                task={t}
                change={(changes) =>
                  patch({
                    tasks: form.tasks.map((task) => (task.id === t.id ? { ...task, ...changes } : task)),
                  })
                }
                remove={
                  form.tasks.length > 1
                    ? () => patch({ tasks: form.tasks.filter((task) => task.id !== t.id) })
                    : undefined
                }
              />
            )}
          </Card>
        )
      })}
      {form.tasks.length < 12 && (
        <Button
          variant="secondary"
          title="Add task"
          onPress={() => {
            const next = newTask()
            patch({ tasks: [...form.tasks, next] })
            expand(next.id)
          }}
        />
      )}
      <Options<Plan['miss']>
        label="If you miss a requirement"
        value={form.miss}
        choices={[
          ['continue', 'Continue'],
          ['restart', 'Restart'],
        ]}
        choose={(miss) => patch({ miss })}
      />
      <Txt size={14} color={C.muted}>
        {missRule[form.miss]}
      </Txt>
      {!!error && (
        <Txt accessibilityRole="alert" accessibilityLiveRegion="polite" color={C.red} size={14}>
          {error}
        </Txt>
      )}
      <Button title="Review challenge" onPress={review} />
      <Button
        title={draft ? 'Cancel' : 'Back to plans'}
        variant="link"
        onPress={() => {
          if (draft) onCancel()
          else {
            setForm(undefined)
            step()
          }
        }}
      />
    </>
  )
}

const css = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  flex: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  right: { flex: 1.2, textAlign: 'right' },
  section: { gap: 9 },
  dash: { height: 3, borderRadius: 3 },
  option: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 11,
    backgroundColor: C.bg,
    minHeight: 46,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    paddingVertical: 5,
  },
  selected: { backgroundColor: C.acid + '16', borderColor: C.acid + '77' },
  pressed: { opacity: 0.75 },
  divider: { paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
})
