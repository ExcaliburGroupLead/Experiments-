import { VisionCard } from './Vision'
import { PlanPanel } from './PlanPanel'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Archive, ChevronDown, ChevronRight, ChevronUp, Flag, Plus } from 'lucide-react-native'
import { addDays } from '../lib/dates'
import { milestones } from '../lib/core/planning'
import {
  definition,
  fmt,
  fullDate,
  label,
  pct,
  runStats,
  scheduleText,
  streak,
  total,
  type Habit,
  type Run,
} from '../lib/model'
import { Art, Bar, Button, C, Card, Txt, useSummit } from './ui'

export { HabitEditor, GoalDetail } from './GoalEditor'

const suggestions = [
  { title: 'Read 24 books', icon: 'book', target: 24, unit: 'books' },
  { title: 'Run 500 miles', icon: 'outside', target: 500, unit: 'miles' },
] as const

const routines = [
  { title: 'Meditate', icon: 'mind', target: 10, step: 5, unit: 'min' },
  { title: 'Deep work', icon: 'work', target: 60, step: 15, unit: 'min' },
] as const

function SectionTitle({
  title,
  onPress,
  accessibilityLabel,
}: {
  title: string
  onPress?: () => void
  accessibilityLabel?: string
}) {
  return (
    <View style={styles.row}>
      <Txt size={19} bold style={styles.flex}>
        {title}
      </Txt>
      {onPress && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          onPress={onPress}
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}
        >
          <Plus size={21} color={C.acid} />
        </Pressable>
      )}
    </View>
  )
}

export function GoalLine({ h }: { h: Habit }) {
  const { s, now, show } = useSummit()
  const steps = h.milestoneGoal ? milestones(s, h.id) : undefined
  const amount = steps?.done ?? total(h, s, now)
  const target = steps?.count ?? h.target
  const rate = pct(amount, target)
  const unit = steps && target === 1 ? 'milestone' : h.unit
  const status =
    now < h.start
      ? 'Starts ' + label(h.start)
      : rate === 100
        ? 'Complete'
        : h.end
          ? (h.end < now ? 'Ended ' : 'By ') + label(h.end)
          : ''
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        h.title + ', ' + (target ? fmt(amount) + ' of ' + fmt(target) + ' ' + unit : 'Add a milestone')
      }
      onPress={() => show({ type: 'goal', id: h.id })}
      style={({ pressed }) => [styles.row, styles.entry, pressed && styles.pressed]}
    >
      <Art icon={h.icon} />
      <View style={[styles.flex, styles.stack]}>
        <View style={styles.row}>
          <Txt bold style={styles.flex}>
            {h.title}
          </Txt>
          <Txt bold color={C.acid}>
            {rate}%
          </Txt>
        </View>
        <Bar rate={rate} />
        <Txt size={14} color={C.muted}>
          {target ? fmt(amount) + ' / ' + fmt(target) + ' ' + unit : 'Add a milestone'}
          {status ? ' · ' + status : ''}
        </Txt>
      </View>
    </Pressable>
  )
}

function HabitLine({ h }: { h: Habit }) {
  const { s, now, show } = useSummit()
  const status =
    now < h.start
      ? 'Starts ' + fullDate(h.start)
      : h.end && h.end < now
        ? 'Ended ' + fullDate(h.end)
        : streak(s, now, h) + ' in a row'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Edit habit"
      onPress={() => show({ type: 'habit', id: h.id })}
      style={({ pressed }) => [styles.row, styles.entry, pressed && styles.pressed]}
    >
      <Art icon={h.icon} />
      <View style={[styles.flex, styles.stack]}>
        <Txt bold>{h.title}</Txt>
        <Txt size={14} color={C.muted}>
          {scheduleText(h)}
          {h.kind === 'count' ? ' · ' + fmt(h.target) + ' ' + h.unit : ''}
        </Txt>
        <Txt size={14} color={C.muted}>
          {status}
        </Txt>
      </View>
      <ChevronRight size={17} color={C.muted} />
    </Pressable>
  )
}

function ChallengeLine({ r }: { r: Run }) {
  const { now, show } = useSummit()
  const { day, done, win, practice, ended } = runStats(r, r.end || now)
  const state = r.archived
    ? done + '/75 logged'
    : win
      ? 'Complete'
      : practice
        ? 'Practice'
        : ended
          ? 'Ended'
          : 'Day ' + day
  const end = addDays(r.startDate, 74)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="View challenge"
      onPress={() => show({ type: 'challenge', id: r.id })}
      style={({ pressed }) => [styles.row, styles.entry, pressed && styles.pressed]}
    >
      <View style={styles.flag}>
        <Flag size={20} color={C.acid} />
      </View>
      <View style={[styles.flex, styles.stack]}>
        <View style={styles.row}>
          <Txt bold style={styles.flex}>
            {definition(r).name}
          </Txt>
          <Txt bold size={14} color={C.acid}>
            {state}
          </Txt>
        </View>
        <Txt size={14} color={C.muted}>
          {r.archived ? 'Scheduled ' + fullDate(r.startDate) : label(r.startDate) + ' – ' + fullDate(end)}
        </Txt>
      </View>
      <ChevronRight size={17} color={C.muted} />
    </Pressable>
  )
}

function Suggestions({ goal }: { goal: boolean }) {
  const { show, pilot } = useSummit()
  return (
    <>
      <Txt color={C.muted} size={15}>
        {goal
          ? pilot
            ? 'Track a number or build a goal from milestones in your daily plan.'
            : 'Set a target for the year. Link it to 75 Hard or add progress yourself.'
          : 'Choose the days you want to check in and how much to do.'}
      </Txt>
      <View style={styles.wrap}>
        {(goal ? suggestions : routines).map((preset) => (
          <Pressable
            key={preset.title}
            accessibilityRole="button"
            accessibilityHint="Customize this suggestion"
            onPress={() => show({ type: 'habit', kind: goal ? 'total' : 'count', preset })}
            style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}
          >
            <Plus size={15} color={C.acid} />
            <Txt size={14}>
              {preset.title}
              {!goal ? ' · ' + preset.target + ' min' : ''}
            </Txt>
          </Pressable>
        ))}
      </View>
    </>
  )
}

function ArchiveList({ runs, habits }: { runs: Run[]; habits: Habit[] }) {
  const { update, toast } = useSummit()
  const [expanded, setExpanded] = useState(false)
  const size = runs.length + habits.length
  if (!size) return null
  const Chevron = expanded ? ChevronUp : ChevronDown
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
        style={({ pressed }) => [styles.row, styles.touch, pressed && styles.pressed]}
      >
        <Archive color={C.muted} size={20} />
        <Txt size={17} bold style={styles.flex}>
          Archive
        </Txt>
        <Txt size={15} color={C.muted}>
          {size}
        </Txt>
        <Chevron color={C.muted} size={18} />
      </Pressable>
      {expanded && (
        <>
          {runs.map((r) => (
            <ChallengeLine key={r.id} r={r} />
          ))}
          {habits.map((h) => (
            <View style={[styles.row, styles.entry]} key={h.id}>
              <Art icon={h.icon} />
              <Txt style={styles.flex}>{h.title}</Txt>
              <Button
                variant="link"
                title="Restore"
                onPress={() => {
                  update((v) => ({
                    ...v,
                    habits: v.habits.map((x) => (x.id === h.id ? { ...x, archived: false } : x)),
                  }))
                  toast(h.kind === 'total' ? 'Goal restored' : 'Habit restored')
                }}
              />
            </View>
          ))}
        </>
      )}
    </Card>
  )
}

export function Goals() {
  const { s, show } = useSummit()
  const active = s.habits.filter((h) => !h.archived)
  const targets = active.filter((h) => h.kind === 'total')
  const habits = active.filter((h) => h.kind !== 'total')
  const challenges = s.runs.filter((r) => !r.archived)
  const addGoal = () => show({ type: 'habit', kind: 'total' })
  const addHabit = () => show({ type: 'habit', kind: 'check' })
  return (
    <>
      <Card>
        <SectionTitle
          title="Personal goals"
          accessibilityLabel="Add goal"
          onPress={targets.length ? addGoal : undefined}
        />
        {targets.length ? (
          targets.map((h) => <GoalLine key={h.id} h={h} />)
        ) : (
          <>
            <Suggestions goal />
            <Button title="Add goal" onPress={addGoal} />
          </>
        )}
      </Card>
      <VisionCard />
      <Card>
        <SectionTitle
          title="Recurring habits"
          accessibilityLabel="Add habit"
          onPress={habits.length ? addHabit : undefined}
        />
        {habits.length ? (
          habits.map((h) => <HabitLine h={h} key={h.id} />)
        ) : (
          <>
            <Suggestions goal={false} />
            <Button title="Add habit" variant="secondary" onPress={addHabit} />
          </>
        )}
      </Card>
      <Card>
        <SectionTitle title="Challenges" />
        <PlanPanel mode="goals" />
        {challenges.map((r) => (
          <ChallengeLine key={r.id} r={r} />
        ))}
        {challenges.length < 2 && (
          <Button
            variant="secondary"
            title="Add a 75-day program"
            onPress={() => show({ type: 'challenge' })}
          />
        )}
      </Card>
      <ArchiveList runs={s.runs.filter((r) => r.archived)} habits={s.habits.filter((h) => h.archived)} />
    </>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  stack: { gap: 5 },
  touch: { minHeight: 44 },
  pressed: { opacity: 0.65 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 11,
    gap: 6,
    minHeight: 44,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.soft,
  },
  entry: {
    paddingTop: 14,
    paddingBottom: 3,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.line,
  },
  add: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: C.acid + '13',
    justifyContent: 'center',
    alignItems: 'center',
  },
  flag: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: C.acid + '13',
    justifyContent: 'center',
    alignItems: 'center',
  },
})
