import { useState, type ReactNode } from 'react'
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native'
import { ChevronDown, ChevronUp } from 'lucide-react-native'
import { defById } from '../lib/challenges'
import { addDays, mondayOf } from '../lib/dates'
import { challengeStreak, isTaskSatisfied, tasksSatisfiedCount } from '../lib/logic'
import {
  closeRun,
  dayComplete,
  definition,
  fmt,
  fullDate,
  label,
  newRun,
  pct,
  range,
  runStats,
  type Run,
} from '../lib/model'
import { Bar, Button, C, Card, DayField, Display, Txt, styles, useSummit } from './ui'

const kinds = ['hard75', 'soft75'] as const
const firstDate = '1900-01-01'
const lastDate = '2199-12-31'
const latestStart = addDays(lastDate, -74)
const hardRules = [
  'Follow your diet with no cheat meals or alcohol.',
  'Complete two uninterrupted 45-minute workouts. Do at least one outside and leave 3–4 hours between sessions.',
  'Drink one gallon (128 oz) of plain water.',
  'Read 10 pages of a nonfiction personal development book.',
  'Take a daily progress photo. You can keep it in your camera roll.',
  'Missing any task means starting again on Day 1.',
]
const softRules = [
  'Eat well and limit alcohol to social occasions.',
  'Train for 45 minutes. You can take one rest day each week from Monday through Sunday.',
  'Drink 3 liters of water.',
  'Read 10 pages of a book that helps you grow.',
  'A missed day ends your streak. You can continue the challenge.',
]

function Expand({
  title,
  children,
  initial = false,
}: {
  title: string
  children: ReactNode
  initial?: boolean
}) {
  const [expanded, setExpanded] = useState(initial)
  const Arrow = expanded ? ChevronUp : ChevronDown
  return (
    <Card style={{ paddingVertical: 10 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={[styles.line, { minHeight: 44 }]}
        onPress={() => setExpanded(!expanded)}
      >
        <Txt bold style={css.flex}>
          {title}
        </Txt>
        <Arrow size={18} color={C.muted} />
      </Pressable>
      {expanded && <View style={{ gap: 14, paddingBottom: 6 }}>{children}</View>}
    </Card>
  )
}

function Rules({ kind, initial }: { kind: Run['defId']; initial?: boolean }) {
  return (
    <Expand title="Challenge rules" initial={initial}>
      {(kind === 'hard75' ? hardRules : softRules).map((rule, i) => (
        <View key={i} style={[styles.row, { alignItems: 'flex-start' }]}>
          <Txt size={14} color={C.acid} bold>
            {'0' + (i + 1)}
          </Txt>
          <Txt size={15} style={css.flex}>
            {rule}
          </Txt>
        </View>
      ))}
      <Txt size={14} color={C.muted}>
        Check-ins follow the local day cutoff in Settings.
      </Txt>
    </Expand>
  )
}

function scheduleError(run: Run | undefined, start: string) {
  if (start < firstDate || start > latestStart || start !== addDays(start, 0))
    return 'Choose a valid start date.'
  if (!run) return ''
  const end = addDays(start, 74)
  const rests = new Set<string>()
  for (const [date, day] of Object.entries(run.days)) {
    if (date > end)
      return 'Day 75 would fall before your last check-in. Choose a later start to keep all recorded days.'
    if (run.defId === 'soft75' && day.workout?.rest) {
      // Practice and the official attempt each have their own weekly allowance.
      const week = (date < start ? 'practice' : 'official') + mondayOf(date)
      if (rests.has(week))
        return 'That date would put two rest days in the same week. Choose another start date.'
      rests.add(week)
    }
  }
  return ''
}

function Schedule({ run, kind }: { run?: Run; kind: Run['defId'] }) {
  const { now, update, pick, toast } = useSummit()
  const [start, setStart] = useState(run?.startDate || now)
  const error = scheduleError(run, start)
  const save = () => {
    if (error || run?.archived || start === run?.startDate) return
    const next = run ? null : newRun(start, kind, now)
    if (
      !update((state) => {
        if (next) {
          if (state.runs.some((r) => !r.archived && r.defId === kind)) return state
          return { ...state, runs: [next, ...state.runs] }
        }
        return {
          ...state,
          runs: state.runs.map((r) => {
            if (r.id !== run?.id || r.archived || scheduleError(r, start)) return r
            const practice = [r.practice || r.startDate, now, start].sort()[0]
            return { ...r, startDate: start, practice }
          }),
        }
      })
    )
      return
    pick(now)
    toast(defById(kind)!.name + ' · Day 1 on ' + fullDate(start))
  }
  const confirm = () => {
    if (run && Object.keys(run.days).length) {
      Alert.alert(
        'Move Day 1 to ' + label(start) + '?',
        'Check-ins stay on their original dates. Days before the new start count as practice. Days from the new start count toward the challenge.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Move Day 1', onPress: save },
        ],
      )
    } else save()
  }
  return (
    <>
      <DayField label="Start date" value={start} max={latestStart} onChange={setStart} />
      <View style={{ gap: 6 }}>
        <Txt size={15}>Day 75 falls on {fullDate(addDays(start, 74))}.</Txt>
        {start > now && (
          <Txt size={14} color={C.muted}>
            You can practice now. These check-ins stay separate from your 75 days.
          </Txt>
        )}
        {start < now && (
          <Txt size={14} color={C.muted}>
            {addDays(start, 74) < now
              ? 'This attempt would already have ended.'
              : 'Earlier dates count toward this attempt. You can fill in past check-ins.'}
          </Txt>
        )}
        {!!error && (
          <Txt color={C.red} size={14}>
            {error}
          </Txt>
        )}
      </View>
      <Button
        title={run ? 'Save start date' : start > now ? 'Schedule challenge' : 'Add challenge'}
        disabled={!!error || run?.startDate === start}
        onPress={confirm}
      />
    </>
  )
}

function ArchivedLog({ run, date }: { run: Run; date: string }) {
  const def = definition(run),
    rec = run.days[date]
  return (
    <Card style={{ marginVertical: 6 }}>
      <Txt bold>
        {fullDate(date)}
        {date < run.startDate ? ' · Practice' : ''}
      </Txt>
      <Txt size={14} color={C.muted}>
        {tasksSatisfiedCount(def, rec)} of {def.tasks.length} tasks complete
      </Txt>
      {def.tasks.map((task) => {
        const entry = rec?.[task.id]
        const done = isTaskSatisfied(def, task, entry)
        return (
          <View key={task.id} style={styles.line}>
            <Txt size={14} style={css.flex}>
              {task.label}
            </Txt>
            <Txt bold size={14} color={done ? C.acid : C.muted}>
              {task.type === 'counter'
                ? fmt(entry?.count || 0) + ' ' + task.unit
                : entry?.rest
                  ? 'Rest'
                  : done
                    ? 'Done'
                    : '—'}
            </Txt>
          </View>
        )
      })}
    </Card>
  )
}

function DayMap({ run, until }: { run: Run; until: string }) {
  const { now, pick } = useSummit()
  const [selected, setSelected] = useState('')
  const choose = (date: string) => (run.archived ? setSelected(selected === date ? '' : date) : pick(date))
  const practice = Object.keys(run.days)
    .filter((date) => date < run.startDate)
    .sort()
    .reverse()
  return (
    <>
      <View style={css.map}>
        <Txt bold size={18}>
          75 days
        </Txt>
        <View style={[styles.row, { marginBottom: 8, flexWrap: 'wrap' }]}>
          {[
            [C.acid, 'Complete'],
            [C.red, 'Missed'],
            [C.muted, 'Open'],
          ].map(([color, text]) => (
            <View style={css.key} key={text}>
              <View style={{ width: 8, height: 8, backgroundColor: color, borderRadius: 4 }} />
              <Txt size={13} color={C.muted}>
                {text}
              </Txt>
            </View>
          ))}
        </View>
        {range(11).map((row) => {
          const start = addDays(run.startDate, row * 7)
          return (
            <View key={start}>
              <View style={{ flexDirection: 'row' }}>
                {range(7).map((col) => {
                  const date = addDays(start, col),
                    number = row * 7 + col + 1
                  if (number > 75) return <View key={number} style={css.flex} />
                  const complete = dayComplete(run, date),
                    missed = !complete && date < until
                  const highlighted = run.archived ? selected === date : date === now
                  const disabled = date > lastDate || (run.archived && date > until && !run.days[date])
                  return (
                    <Pressable
                      key={date}
                      disabled={disabled}
                      accessibilityRole="button"
                      accessibilityLabel={
                        'Day ' +
                        number +
                        ', ' +
                        fullDate(date) +
                        ', ' +
                        (complete ? 'complete' : missed ? 'missed' : disabled ? 'unavailable' : 'open')
                      }
                      accessibilityState={{ disabled, selected: highlighted }}
                      onPress={() => choose(date)}
                      style={({ pressed }) => [
                        css.tile,
                        pressed && css.pressed,
                        disabled && { opacity: 0.4 },
                      ]}
                    >
                      <View
                        style={[
                          css.cell,
                          complete && { backgroundColor: C.acid },
                          missed && { backgroundColor: '#382124' },
                          highlighted && { borderColor: complete ? C.text : C.acid },
                        ]}
                      >
                        <Txt
                          size={14}
                          bold
                          color={complete ? C.bg : missed ? C.red : highlighted ? C.acid : C.muted}
                        >
                          {number}
                        </Txt>
                      </View>
                    </Pressable>
                  )
                })}
              </View>
              {run.archived && selected >= start && selected <= addDays(start, 6) && (
                <ArchivedLog run={run} date={selected} />
              )}
            </View>
          )
        })}
      </View>
      {!!practice.length && (
        <Expand title={'Practice check-ins · ' + practice.length}>
          {practice.map((date) => (
            <View key={date}>
              <Pressable
                accessibilityRole="button"
                style={[styles.line, { minHeight: 44 }]}
                onPress={() => choose(date)}
              >
                <Txt size={15}>{fullDate(date)}</Txt>
                <Txt size={14} bold color={C.acid}>
                  {tasksSatisfiedCount(definition(run), run.days[date])}/{definition(run).tasks.length}
                </Txt>
              </Pressable>
              {run.archived && selected === date && <ArchivedLog run={run} date={date} />}
            </View>
          ))}
        </Expand>
      )}
    </>
  )
}

function Attempt({ run }: { run: Run }) {
  const { now, update, pick, toast } = useSummit()
  const def = definition(run)
  const until = run.end || now
  const stat = runStats(run, until)
  const state = run.archived
    ? 'Archived'
    : stat.win
      ? 'Complete'
      : stat.ended
        ? 'Ended'
        : stat.practice
          ? 'Practice mode'
          : 'Day ' + stat.day
  const finish = (restart: boolean) => {
    if (run.archived || (restart && now > latestStart)) return
    Alert.alert(
      restart ? 'Restart from Day 1?' : 'Archive this attempt?',
      'You can review this attempt and its check-ins in Goals under Archive. ' +
        (restart ? 'A new ' + def.name + ' attempt starts today. ' : '') +
        'Your personal goals stay in place.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: restart ? 'Restart today' : 'Archive',
          style: 'destructive',
          onPress: () => {
            const next = restart ? newRun(now, run.defId, now) : undefined
            if (
              !update((state) =>
                state.runs.some((r) => r.id === run.id && !r.archived)
                  ? closeRun(state, run.id, now, next)
                  : state,
              )
            )
              return
            pick(now)
            toast(restart ? 'New attempt started' : 'Attempt archived')
          },
        },
      ],
    )
  }
  return (
    <>
      <Card>
        <View style={styles.line}>
          <Txt bold size={20}>
            {def.name}
          </Txt>
          <Txt bold color={C.acid} size={15} style={{ flexShrink: 1, textAlign: 'right' }}>
            {state}
          </Txt>
        </View>
        <View style={css.stats}>
          <Display size={48}>{stat.done}</Display>
          <Txt size={16} bold color={C.muted}>
            / 75 days complete
          </Txt>
        </View>
        <Bar rate={pct(stat.done, 75)} />
        <Txt size={14}>
          {fullDate(run.startDate)} – {fullDate(addDays(run.startDate, 74))}
        </Txt>
        <Txt size={14} color={C.muted}>
          {run.archived && run.end
            ? 'Archived ' + fullDate(run.end)
            : stat.practice
              ? 'Practice check-ins stay separate. Day 1 starts on ' + label(run.startDate) + '.'
              : challengeStreak(def, run, until) +
                ' days in a row · ' +
                (stat.strict ? 'Strict rules' : 'Flexible tracking')}
        </Txt>
      </Card>
      {!run.archived && stat.strict && stat.fail !== null && (
        <Card style={{ borderColor: '#663d3b' }}>
          <Txt bold color={C.red}>
            Day {stat.fail} is incomplete
          </Txt>
          <Txt size={15}>
            If you forgot to log a task, update that day. If you missed a task, restart from Day 1.
          </Txt>
          <Button
            title={'Review Day ' + stat.fail}
            onPress={() => pick(addDays(run.startDate, stat.fail! - 1))}
          />
          <Button
            title="Restart today"
            variant="secondary"
            disabled={now > latestStart}
            onPress={() => finish(true)}
          />
        </Card>
      )}
      {!run.archived && (
        <Expand title="Change start date" initial={stat.practice}>
          <Schedule run={run} kind={run.defId} />
        </Expand>
      )}
      <Rules kind={run.defId} />
      <DayMap run={run} until={until} />
      {!run.archived && (
        <Expand title="Manage attempt">
          {run.defId === 'hard75' && (
            <View style={styles.line}>
              <View style={[css.flex, { gap: 6 }]}>
                <Txt bold>Flexible tracking</Txt>
                <Txt size={14} color={C.muted}>
                  Hide restart prompts and keep the six daily tasks.
                </Txt>
              </View>
              <Switch
                accessibilityLabel="Flexible tracking"
                value={run.softMode}
                trackColor={{ true: C.acid, false: C.line }}
                thumbColor={C.text}
                onValueChange={(value) =>
                  void update((state) => ({
                    ...state,
                    runs: state.runs.map((r) =>
                      r.id === run.id && !r.archived ? { ...r, softMode: value } : r,
                    ),
                  }))
                }
              />
            </View>
          )}
          <Button
            title="Restart from Day 1"
            variant="secondary"
            disabled={now > latestStart}
            onPress={() => finish(true)}
          />
          <Button title="Archive attempt" variant="danger" onPress={() => finish(false)} />
        </Expand>
      )}
    </>
  )
}

function AddChallenge({ available }: { available: Run['defId'][] }) {
  const [selected, select] = useState(available[0])
  const kind = available.includes(selected) ? selected : available[0]
  return (
    <>
      <View style={styles.row}>
        {kinds.map((id) => {
          const disabled = !available.includes(id)
          return (
            <Pressable
              key={id}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityState={{ checked: kind === id, disabled }}
              onPress={() => select(id)}
              style={({ pressed }) => [css.option, kind === id && css.chosen, pressed && css.pressed]}
            >
              <Txt bold color={kind === id ? C.acid : C.muted}>
                {defById(id)!.name}
              </Txt>
              {disabled && (
                <Txt size={12} color={C.muted}>
                  Already added
                </Txt>
              )}
            </Pressable>
          )
        })}
      </View>
      <Txt color={C.muted} size={15}>
        {defById(kind)!.tagline}
      </Txt>
      <Schedule kind={kind} />
      <Rules kind={kind} initial />
    </>
  )
}

export function Challenge({ id }: { id?: string }) {
  const { s } = useSummit()
  if (id !== undefined) {
    const run = s.runs.find((r) => r.id === id)
    return run ? <Attempt key={id} run={run} /> : <Txt color={C.muted}>This attempt is unavailable.</Txt>
  }
  const available = kinds.filter((kind) => !s.runs.some((r) => r.defId === kind && !r.archived))
  if (!available.length)
    return (
      <Txt color={C.muted}>
        75 Hard and 75 Soft are both active. Open either in Goals to restart or archive an attempt.
      </Txt>
    )
  return <AddChallenge available={available} />
}

const css = StyleSheet.create({
  flex: { flex: 1 },
  stats: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  map: { gap: 4 },
  tile: { flex: 1, padding: 2, minHeight: 46 },
  cell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.soft,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 10,
  },
  option: {
    flex: 1,
    minHeight: 62,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: C.line,
    borderWidth: 1,
    backgroundColor: C.panel,
    gap: 2,
  },
  chosen: { backgroundColor: '#222b17', borderColor: C.acid },
  pressed: { opacity: 0.65 },
})
