import { MilestoneProgress, Milestones, RestLink } from './Extras'
import { goalAmount, goalPace } from '../lib/core/activity'
import { promote } from '../lib/core/archive'
import { useState } from 'react'
import { Alert, Pressable, StyleSheet, View } from 'react-native'
import { addDays, dayNumFor } from '../lib/dates'
import {
  type Habit,
  dayOf,
  fmt,
  fullDate,
  icons,
  label,
  logHabit,
  pct,
  rounded,
  sources,
  total,
  uid,
  week,
  within,
} from '../lib/model'

import { Check, ChevronDown, ChevronUp, Link2, Minus, Plus } from 'lucide-react-native'
import { Art, Bar, Button, C, DayField, Field, Txt, useSummit } from './ui'

const maxAmount = 1e12
const types = ['check', 'count', 'total'] as const
const kindLabels = { check: 'Check-in', count: 'Daily count', total: 'Goal' }
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// Keep partial input such as "0." in the field until the user saves it.
function parseAmount(input: string, allowZero = false) {
  const text = input.trim().replace(',', '.')
  if (!/^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(text)) return null
  const amount = Number(text)
  return amount <= maxAmount && (allowZero || amount > 0) ? amount : null
}

function validDate(day: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(day) && day >= '1900-01-01' && day <= '2199-12-31' && addDays(day, 0) === day
  )
}

function defaultSchedule(kind: Habit['kind'], date: string) {
  const start = kind === 'total' && date < '2027-01-01' ? '2027-01-01' : date
  return { start, end: kind === 'total' ? start.slice(0, 4) + '-12-31' : undefined }
}

function linkText(id: string) {
  if (!id.startsWith('75:')) return 'Linked habit entries and manual contributions both count.'
  const note =
    id === '75:read'
      ? ' Each reading check-in adds 10 pages.'
      : id === '75:minutes'
        ? ' Each workout adds 45 minutes.'
        : id === '75:workouts'
          ? ' Each checked workout adds one session.'
          : ''
  return (
    'Official challenge logs count automatically. Practice stays separate.' +
    note +
    ' You can also add progress by hand.'
  )
}

type EditorProps = { id?: string; kind?: Habit['kind']; preset?: Partial<Habit> }

function Segment({ title, selected, press }: { title: string; selected: boolean; press: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={press}
      style={({ pressed }) => [styles.segment, selected && styles.selected, pressed && styles.pressed]}
    >
      <Txt size={14} color={selected ? C.acid : C.muted} bold style={{ textAlign: 'center' }}>
        {title}
      </Txt>
    </Pressable>
  )
}

function SourceField({ value, choose }: { value?: string; choose: (id?: string) => void }) {
  const { s } = useSummit()
  const [expanded, expand] = useState(false)
  const list = sources(s).filter((x) => x.id === value || !s.habits.some((h) => h.archived && h.id === x.id))
  const selected = list.find((x) => x.id === value)
  const Chevron = expanded ? ChevronUp : ChevronDown
  return (
    <View style={styles.stack}>
      <Txt size={14} bold>
        Count progress from
      </Txt>
      <View style={styles.box}>
        <Pressable
          style={styles.choice}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => expand(!expanded)}
        >
          <Link2 color={C.acid} size={19} />
          <Txt style={styles.flex}>{selected?.title ?? 'Manual entries'}</Txt>
          <Chevron color={C.muted} size={19} />
        </Pressable>
        {expanded &&
          [{ title: 'Manual entries', id: '' }, ...list].map((x) => {
            const checked = x.id === (value ?? '')
            return (
              <Pressable
                key={x.id || 'manual'}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                onPress={() => {
                  choose(x.id || undefined)
                  expand(false)
                }}
                style={({ pressed }) => [styles.choice, styles.divider, pressed && styles.pressed]}
              >
                <Txt style={styles.flex} color={checked ? C.acid : C.text}>
                  {x.title}
                </Txt>
                {checked && <Check size={18} color={C.acid} />}
              </Pressable>
            )
          })}
      </View>
      {selected && (
        <Txt size={14} color={C.muted}>
          {linkText(selected.id)}
        </Txt>
      )}
    </View>
  )
}

export function HabitEditor(props: EditorProps) {
  const { s } = useSummit()
  const original = s.habits.find((h) => h.id === props.id)
  if (props.id && (!original || original.archived)) return <Txt>Open Goals to review the latest record.</Txt>
  return <Editor key={props.id || 'new'} {...props} original={original} />
}

function Editor({ original, kind = 'check', preset }: EditorProps & { original?: Habit }) {
  const { s, now, day, update, show, toast, pilot } = useSummit()
  const [bySteps, setBySteps] = useState(false)
  const [opened] = useState(original)
  const [form, set] = useState<Habit>(
    () =>
      original ?? {
        id: uid(),
        kind,
        title: '',
        icon: kind === 'total' ? 'target' : 'star',
        weekdays: week,
        target: 1,
        step: 1,
        unit: '',
        logs: {},
        archived: false,
        ...defaultSchedule(kind, day),
        ...preset,
      },
  )
  const [qty, setQty] = useState(String(form.target))
  const [step, setStep] = useState(String(form.step))
  const [expanded, setExpanded] = useState(false)
  const [error, setError] = useState('')
  const goal = form.kind === 'total',
    count = form.kind === 'count',
    milestoneGoal = goal && (original ? !!original.milestoneGoal : pilot && bySteps)
  const src = sources(s).find((x) => x.id === form.linked)
  const patch = (change: Partial<Habit>) => {
    setError('')
    set((prev) => ({ ...prev, ...change }))
  }
  function save() {
    const title = form.title.trim()
    const target = (goal && !milestoneGoal) || count ? parseAmount(qty) : 1
    const increment = count ? parseAmount(step) : 1
    if (!title) return setError('Choose a name first.')
    if (!target || !increment) return setError('Enter a positive amount with up to three decimal places.')
    if (!goal && !form.weekdays.length) return setError('Choose at least one weekday.')
    if (
      !validDate(form.start) ||
      ((goal || !!form.end) && (!form.end || !validDate(form.end) || form.end < form.start))
    )
      return setError('Choose a valid date range ending on or after the start date.')
    if (
      !goal &&
      form.end &&
      !form.weekdays.some((i) => (i - dayOf(form.start) + 7) % 7 < dayNumFor(form.start, form.end!))
    )
      return setError('The date range has no scheduled days. Choose another weekday or extend the range.')
    if (goal && !milestoneGoal && form.linked && !src)
      return setError('Choose an available source or use manual entries.')
    const clean: Habit = {
      ...form,
      title,
      target,
      step: increment,
      weekdays: goal ? week : form.weekdays,
      unit: milestoneGoal ? 'milestones' : goal || count ? src?.unit || form.unit.trim() || 'times' : '',
      linked: goal && !milestoneGoal ? src?.id : undefined,
      ...(milestoneGoal ? { milestoneGoal: true as const } : {}),
      notes: form.notes?.trim(),
    }
    const commit = () => {
      if (
        !update((v) => {
          const live = v.habits.find((h) => h.id === clean.id)
          if (opened ? !live || live.archived || live.milestoneGoal !== opened.milestoneGoal : live) return v
          if (
            milestoneGoal &&
            opened &&
            live &&
            (live.title !== opened.title ||
              live.icon !== opened.icon ||
              live.notes !== opened.notes ||
              live.start !== opened.start ||
              live.end !== opened.end)
          )
            return v
          return {
            ...(milestoneGoal && v.version === 3 ? promote(v) : v),
            habits: live
              ? v.habits.map((h) => (h.id === clean.id ? { ...clean, logs: h.logs } : h))
              : [...v.habits, clean],
          }
        })
      )
        return setError('Couldn’t save this change. Reopen the latest record and try again.')
      if (milestoneGoal && !original) {
        show({ type: 'planner', goalId: clean.id, day: clean.start > now ? clean.start : now })
        return
      }
      show(null)
      toast(
        (goal ? 'Goal' : 'Habit') +
          (original ? ' updated' : ' added') +
          (form.start > now ? ' · Starts ' + label(form.start) : ''),
      )
    }
    if (original) {
      const excluded = Object.keys(original.logs).filter(
        (k) =>
          original.logs[k] > 0 &&
          within(k, original.start, original.end) &&
          original.weekdays.includes(dayOf(k)) &&
          (!within(k, clean.start, clean.end) || !clean.weekdays.includes(dayOf(k))),
      )
      if (excluded.length)
        return Alert.alert(
          'Change the schedule?',
          'This excludes ' +
            excluded.length +
            ' logged ' +
            (excluded.length === 1 ? 'day' : 'days') +
            ' from progress. The entries will stay saved.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Save changes', onPress: commit },
          ],
        )
    }
    commit()
  }
  function archive() {
    if (!original) return
    Alert.alert(
      'Archive ' + (goal ? 'goal' : 'habit') + '?',
      milestoneGoal
        ? 'The goal moves to your archive. Its tasks stay in your daily plan.'
        : '“' + original.title + '” and its logs will stay available in Goals.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          onPress: () => {
            if (
              !update((v) => ({
                ...v,
                habits: v.habits.map((h) => (h.id === original.id ? { ...h, archived: true } : h)),
              }))
            )
              return
            show(null)
            toast('Moved to the archive')
          },
        },
      ],
    )
  }
  return (
    <>
      {!original && (
        <View style={styles.segmented}>
          {types.map((k) => (
            <Segment
              key={k}
              selected={form.kind === k}
              title={kindLabels[k]}
              press={() => {
                if (k !== form.kind) patch({ kind: k, linked: undefined, ...defaultSchedule(k, day) })
              }}
            />
          ))}
        </View>
      )}
      {!original && !(pilot && goal) && (
        <Txt size={14} color={C.muted}>
          {goal
            ? 'Build a total over time, manually or from a habit.'
            : count
              ? 'Reach a daily amount on the days you choose.'
              : 'Check it off once on each scheduled day.'}
        </Txt>
      )}
      <Field
        label={goal ? 'Goal name' : 'Habit name'}
        value={form.title}
        maxLength={120}
        onChangeText={(title) => patch({ title })}
        placeholder={milestoneGoal ? 'Publish my first book' : goal ? 'Read 24 books' : 'Morning walk'}
        returnKeyType="done"
      />
      {pilot && goal && !original && (
        <View style={styles.stack}>
          <Txt size={14} bold>
            Track progress by
          </Txt>
          <View style={styles.segmented}>
            <Segment
              title="Number"
              selected={!bySteps}
              press={() => {
                setError('')
                setBySteps(false)
              }}
            />
            <Segment
              title="Milestones"
              selected={bySteps}
              press={() => {
                setError('')
                setBySteps(true)
              }}
            />
          </View>
          <Txt size={14} color={C.muted}>
            {milestoneGoal
              ? 'Each task you finish counts as one milestone. Add the first one after you create the goal.'
              : 'Build a total over time, manually or from a habit.'}
          </Txt>
          {milestoneGoal && s.version === 3 && (
            <Txt size={13} color={C.muted}>
              Creating this goal saves a recovery copy and upgrades this tracker. Reopen it in this build or
              newer.
            </Txt>
          )}
        </View>
      )}
      {goal && !milestoneGoal && <SourceField value={form.linked} choose={(linked) => patch({ linked })} />}
      {(count || (goal && !milestoneGoal)) && (
        <View style={styles.row}>
          <View style={styles.flex}>
            <Field
              label={goal ? 'Target' : 'Daily target'}
              value={qty}
              selectTextOnFocus
              keyboardType="decimal-pad"
              onChangeText={(next) => {
                setError('')
                setQty(next)
              }}
              maxLength={18}
            />
          </View>
          <View style={styles.flex}>
            <Field
              label="Unit"
              value={src?.unit || form.unit}
              editable={!src}
              maxLength={24}
              onChangeText={(unit) => patch({ unit })}
              placeholder="miles, pages…"
              autoCapitalize="none"
            />
          </View>
        </View>
      )}
      {count && (
        <Field
          label="Amount per tap"
          value={step}
          keyboardType="decimal-pad"
          selectTextOnFocus
          maxLength={18}
          onChangeText={(next) => {
            setError('')
            setStep(next)
          }}
        />
      )}
      {!goal && (
        <View style={styles.stack}>
          <View style={styles.row}>
            <Txt bold style={styles.flex}>
              Repeat
            </Txt>
            <Pressable
              accessibilityRole="button"
              style={styles.control}
              onPress={() => patch({ weekdays: form.weekdays.length === 7 ? week.slice(0, 5) : week })}
            >
              <Txt size={14} color={C.acid} bold>
                {form.weekdays.length === 7 ? 'Weekdays only' : 'Every day'}
              </Txt>
            </Pressable>
          </View>
          <View style={styles.days}>
            {week.map((v) => {
              const selected = form.weekdays.includes(v)
              return (
                <Pressable
                  key={v}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={weekdays[v]}
                  style={({ pressed }) => [
                    styles.day,
                    selected && styles.selected,
                    pressed && styles.pressed,
                  ]}
                  onPress={() =>
                    patch({
                      weekdays: selected ? form.weekdays.filter((x) => x !== v) : [...form.weekdays, v],
                    })
                  }
                >
                  <Txt bold size={15} color={selected ? C.acid : C.muted}>
                    {weekdays[v].slice(0, 1)}
                  </Txt>
                </Pressable>
              )
            })}
          </View>
        </View>
      )}
      <DayField
        label="Starts"
        value={form.start}
        onChange={(start) => patch({ start, end: form.end && form.end < start ? start : form.end })}
      />
      {(goal || !!form.end) && (
        <DayField
          label={goal ? 'Deadline' : 'Ends'}
          value={form.end || form.start}
          min={form.start}
          onChange={(end) => patch({ end })}
        />
      )}
      {!goal && (
        <Pressable
          accessibilityRole="button"
          style={styles.control}
          onPress={() => patch({ end: form.end ? undefined : [form.start, now].sort()[1] })}
        >
          {form.end ? <Minus size={17} color={C.acid} /> : <Plus size={17} color={C.acid} />}
          <Txt size={15} bold color={C.acid}>
            {form.end ? 'Remove end date' : 'Add an end date'}
          </Txt>
        </Pressable>
      )}
      <View style={styles.stack}>
        <Pressable
          style={styles.row}
          accessibilityState={{ expanded }}
          accessibilityRole="button"
          onPress={() => setExpanded(!expanded)}
        >
          <Art icon={form.icon} />
          <Txt bold style={styles.flex}>
            Choose icon
          </Txt>
          {expanded ? <ChevronUp size={19} color={C.muted} /> : <ChevronDown size={19} color={C.muted} />}
        </Pressable>
        {expanded && (
          <View style={styles.icons}>
            {icons.map((icon) => (
              <Pressable
                accessibilityLabel={icon}
                key={icon}
                accessibilityRole="radio"
                accessibilityState={{ checked: form.icon === icon }}
                style={[styles.icon, form.icon === icon && styles.selected]}
                onPress={() => {
                  patch({ icon })
                  setExpanded(false)
                }}
              >
                <Art icon={icon} />
              </Pressable>
            ))}
          </View>
        )}
      </View>
      <Field
        label={goal ? 'Plan (optional)' : 'Notes (optional)'}
        value={form.notes || ''}
        onChangeText={(notes) => patch({ notes })}
        maxLength={500}
        multiline
        placeholder={goal ? 'What will help you reach this goal?' : 'When or where?'}
      />
      {original && (
        <Txt size={14} color={C.muted}>
          {milestoneGoal
            ? 'Each linked task counts once. Changing these dates keeps your tasks on their scheduled days.'
            : 'Changing the schedule or target also updates past progress.'}
        </Txt>
      )}
      {!!error && (
        <Txt color={C.red} size={14}>
          {error}
        </Txt>
      )}
      {original && !goal && <RestLink h={original} />}
      <Button title={original ? 'Save changes' : goal ? 'Create goal' : 'Create habit'} onPress={save} />
      {original && (
        <Button title={goal ? 'Archive goal' : 'Archive habit'} variant="danger" onPress={archive} />
      )}
    </>
  )
}

export function GoalDetail({ id }: { id: string }) {
  const { s } = useSummit()
  const h = s.habits.find((x) => x.id === id && x.kind === 'total' && !x.archived)
  if (!h) return <Txt>Check the archive for this goal.</Txt>
  return h.milestoneGoal ? <MilestoneProgress key={id} h={h} /> : <Progress key={id} h={h} />
}

function Progress({ h }: { h: Habit }) {
  const { s, now, day, show, update, toast } = useSummit()
  const last = h.end && h.end < now ? h.end : now
  const [entry, setEntry] = useState(within(day, h.start, last) ? day : last)
  const [input, setInput] = useState('')
  const [replace, setReplace] = useState(false)
  const [error, fail] = useState('')
  const [limit, setLimit] = useState(5)
  const [editing, setEditing] = useState('')
  const [replacement, setReplacement] = useState('')
  const done = total(h, s, now),
    rate = pct(done, h.target)
  const left = h.end ? dayNumFor(now, h.end) : 0
  const current = h.logs[entry] || 0
  const source = sources(s).find((x) => x.id === h.linked)
  const credited = goalAmount(s, h.id, now)
  const manual = total({ ...h, linked: undefined }, s, now) - credited
  const entries = Object.keys(h.logs)
    .filter((k) => h.logs[k] > 0)
    .sort()
    .reverse()
  function save(date: string, text: string, override: boolean, history = false) {
    const n = parseAmount(text, override)
    const prior = h.logs[date] || 0
    const invalid = (message: string) => (history ? Alert.alert('Check the entry', message) : fail(message))
    if (n === null || !Number.isFinite(n) || n + (override ? 0 : prior) > maxAmount)
      return invalid('Enter a valid amount with up to three decimal places.')
    if (!within(date, h.start, last) || !validDate(date))
      return invalid('Choose a date in the goal period through today.')
    const commit = () => {
      if (
        !update((v) => {
          const live = v.habits.find((x) => x.id === h.id)
          if (!live || live.archived) return v
          const amount = rounded(n + (override ? 0 : live.logs[date] || 0))
          return logHabit(v, date, h.id, amount)
        })
      )
        return
      show(null)
      toast(!n ? 'Entry removed' : 'Progress saved')
    }
    if (override && !n && prior)
      return Alert.alert(
        'Remove this contribution?',
        'Only the manual entry from ' + fullDate(date) + ' will be removed.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Remove', style: 'destructive', onPress: commit },
        ],
      )
    commit()
  }
  return (
    <>
      <View style={styles.row}>
        <Art icon={h.icon} />
        <Txt size={21} bold style={styles.flex}>
          {h.title}
        </Txt>
        <Txt size={23} color={C.acid} bold>
          {rate}%
        </Txt>
      </View>
      <Bar rate={rate} />
      <View style={styles.stack}>
        <Txt bold size={19}>
          {fmt(done)} / {fmt(h.target)} {h.unit}
        </Txt>
        <Txt size={14} color={C.muted}>
          {rate === 100
            ? 'Target reached'
            : now < h.start
              ? 'Starts ' + fullDate(h.start)
              : h.end && h.end < now
                ? 'Ended ' + fullDate(h.end)
                : fmt(rounded(h.target - done)) +
                  ' ' +
                  h.unit +
                  ' left' +
                  (h.end ? ' by ' + fullDate(h.end) : '')}
        </Txt>
        {left > 7 && now >= h.start && rate < 100 && (
          <Txt size={14} color={C.muted}>
            Weekly pace to finish · {fmt(goalPace(h.target - done, left, h.unit)!)} {h.unit}
          </Txt>
        )}
        {credited > 0 && (
          <Txt size={14} color={C.acid}>
            From challenges · {fmt(credited)} {h.unit}. Edit the original entry on Today.
          </Txt>
        )}
        {!!h.notes && <Txt>{h.notes}</Txt>}
      </View>
      <Milestones h={h} />
      {source && (
        <View style={styles.info}>
          <View style={styles.row}>
            <Txt size={14} style={styles.flex} color={C.muted}>
              {source.title}
            </Txt>
            <Txt bold>{fmt(rounded(done - manual))}</Txt>
          </View>
          <View style={styles.row}>
            <Txt size={14} style={styles.flex} color={C.muted}>
              Manual entries
            </Txt>
            <Txt bold>{fmt(manual)}</Txt>
          </View>
        </View>
      )}
      {now >= h.start && (
        <View style={styles.stack}>
          <DayField
            label="Entry date"
            value={entry}
            min={h.start}
            max={last}
            onChange={(d) => {
              setEntry(d)
              setReplace(false)
              setInput('')
              fail('')
            }}
          />
          {current > 0 && (
            <>
              <Txt size={14} color={C.muted}>
                Already logged by hand · {fmt(current)} {h.unit}
              </Txt>
              <View style={styles.segmented}>
                <Segment
                  title="Add"
                  selected={!replace}
                  press={() => {
                    setReplace(false)
                    setInput('')
                  }}
                />
                <Segment
                  title="Replace"
                  selected={replace}
                  press={() => {
                    setReplace(true)
                    setInput(String(current))
                  }}
                />
              </View>
            </>
          )}
          <Field
            label={(replace ? 'Replacement' : 'Amount to add') + ' (' + h.unit + ')'}
            value={input}
            onChangeText={(v) => {
              setInput(v)
              fail('')
            }}
            keyboardType="decimal-pad"
            maxLength={18}
            placeholder="0"
            selectTextOnFocus
          />
          {!!error && (
            <Txt size={14} color={C.red}>
              {error}
            </Txt>
          )}
          <Button
            title="Save progress"
            disabled={!input.trim()}
            onPress={() => save(entry, input, replace)}
          />
        </View>
      )}
      <Button variant="secondary" title="Edit goal" onPress={() => show({ type: 'habit', id: h.id })} />
      {!!entries.length && (
        <View style={styles.stack}>
          <Txt bold>Manual entries</Txt>
          {entries.slice(0, limit).map((k) => {
            const eligible = within(k, h.start, last)
            const isOpen = editing === k
            return (
              <View key={k} style={styles.divider}>
                <Pressable
                  accessibilityRole="button"
                  disabled={!eligible}
                  accessibilityState={{ expanded: isOpen, disabled: !eligible }}
                  onPress={() => {
                    setEditing(isOpen ? '' : k)
                    setReplacement(String(h.logs[k]))
                  }}
                  style={styles.control}
                >
                  <Txt style={styles.flex} size={14} color={C.muted}>
                    {fullDate(k)}
                    {!eligible ? ' · Excluded' : ''}
                  </Txt>
                  <Txt bold>
                    {fmt(h.logs[k])} {h.unit}
                  </Txt>
                  {eligible &&
                    (isOpen ? (
                      <ChevronUp size={17} color={C.muted} />
                    ) : (
                      <ChevronDown size={17} color={C.muted} />
                    ))}
                </Pressable>
                {isOpen && (
                  <View style={styles.stack}>
                    <Field
                      label="Replacement amount"
                      value={replacement}
                      keyboardType="decimal-pad"
                      selectTextOnFocus
                      onChangeText={setReplacement}
                      maxLength={18}
                    />
                    <Button
                      title="Update entry"
                      variant="secondary"
                      onPress={() => save(k, replacement, true, true)}
                    />
                  </View>
                )}
              </View>
            )
          })}
          {entries.length > limit && (
            <Button title="Show more entries" variant="link" onPress={() => setLimit(limit + 10)} />
          )}
        </View>
      )}
    </>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  flex: { flex: 1, minWidth: 0 },
  stack: { gap: 10 },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  icon: { padding: 3, borderRadius: 15, borderWidth: 1, borderColor: 'transparent' },
  days: { gap: 4, flexDirection: 'row' },
  day: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmented: { flexDirection: 'row', padding: 4, gap: 3, backgroundColor: C.bg, borderRadius: 14 },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  selected: { backgroundColor: C.acid + '16', borderColor: C.acid + '77' },
  pressed: { opacity: 0.7 },
  control: { minHeight: 44, alignItems: 'center', flexDirection: 'row', gap: 8 },
  choice: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    minHeight: 48,
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  divider: { borderTopColor: C.line, borderTopWidth: StyleSheet.hairlineWidth },
  box: { borderRadius: 13, backgroundColor: C.bg, borderColor: C.line, borderWidth: 1, overflow: 'hidden' },
  info: { backgroundColor: C.bg, borderRadius: 13, padding: 14, gap: 12 },
})
