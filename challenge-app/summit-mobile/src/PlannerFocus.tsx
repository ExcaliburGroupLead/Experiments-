import { useEffect, useState } from 'react'
import { Alert, AppState, View } from 'react-native'
import { Timer } from 'lucide-react-native'
import { fmt, fullDate, uid } from '../lib/model'
import {
  cancelFocus,
  eligibleMinuteHabit,
  finishFocus,
  focusLeft,
  focusMinutes,
  habitMinutes,
  pauseFocus,
  resumeFocus,
  startFocus,
  type DayTask,
  type FocusTimer,
} from '../lib/core/planner'
import { Bar, Button, C, Card, Display, Field, Txt, styles, useSummit } from './ui'
import { Choice, S, usePlanner } from './PlannerUI'

// Only the countdown repaints every second. Its source of truth survives a restart.
function useRemaining(timer: FocusTimer) {
  const [clock, tick] = useState(() => Date.now())
  useEffect(() => {
    const read = () => tick(Date.now())
    read()
    if (timer.runningSince === undefined) return
    const handle = setInterval(() => {
      const stamp = Date.now()
      tick(stamp)
      if (!focusLeft(timer, stamp)) clearInterval(handle)
    }, 500)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') read()
    })
    return () => {
      clearInterval(handle)
      sub.remove()
    }
  }, [timer])
  return focusLeft(timer, clock)
}
const duration = (ms: number) => {
  const seconds = Math.ceil(ms / 1000)
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
}
export function TimerLabel({ timer }: { timer: FocusTimer }) {
  const left = useRemaining(timer)
  return (
    <Txt bold color={C.acid} size={14}>
      {left
        ? (timer.runningSince === undefined ? 'Paused · ' : 'Focus · ') + duration(left)
        : 'Focus complete · Review'}
    </Txt>
  )
}

type Props = { task: DayTask; back: () => void }
export function FocusSetup({ task, back }: Props) {
  const { now, s } = useSummit()
  const { plan, commit } = usePlanner()
  const [input, set] = useState('25')
  const minutes = Number(input)
  const valid = Number.isInteger(minutes) && minutes >= 15 && minutes <= 90 && task.day === now
  const logged = focusMinutes(plan, task.id)
  const canCredit = s.habits.some((h) => eligibleMinuteHabit(h, task.day, plan))
  return (
    <>
      <Card>
        <View style={styles.row}>
          <Timer color={C.acid} size={18} />
          <Txt bold color={C.acid} size={12} style={S.eyebrow}>
            FOCUS SESSION
          </Txt>
        </View>
        <Txt bold size={21}>
          {task.title}
        </Txt>
        {logged > 0 && (
          <Txt color={C.muted} size={14}>
            {logged} min logged on this task
          </Txt>
        )}
        <View style={S.wrap}>
          {[15, 25, 45, 60, 90].map((n) => (
            <Choice
              text={String(n)}
              key={n}
              selected={minutes === n}
              onPress={() => set(String(n))}
              label={n + ' minutes'}
            />
          ))}
        </View>
        <Field
          label="Minutes"
          inputMode="numeric"
          maxLength={2}
          onChangeText={set}
          value={input}
          selectTextOnFocus
        />
        <Txt color={C.muted} size={14}>
          Choose 15–90 minutes. When time is up, review the session before logging it.
          {canCredit ? ' You can also add the time to a habit.' : ''}
        </Txt>
        <Button
          title={valid ? 'Start ' + minutes + ' min' : 'Start focus'}
          disabled={!valid}
          onPress={() => {
            commit((p) => startFocus(p, { id: uid(), day: now, taskId: task.id, minutes }, Date.now(), now))
          }}
        />
      </Card>
      <Button title="Back to tasks" variant="link" onPress={back} />
    </>
  )
}

export function ActiveFocus({ task, timer, back }: Props & { timer: FocusTimer }) {
  const { s, now, toast } = useSummit()
  const { plan, commit } = usePlanner()
  const [target, choose] = useState(timer.habitId ?? null)
  const left = useRemaining(timer)
  const paused = timer.runningSince === undefined
  const choices = s.habits.filter((h) => eligibleMinuteHabit(h, timer.day, plan))
  const selected = choices.find((h) => h.id === target)
  const current = selected?.logs[timer.day] ?? 0
  const prior = selected ? habitMinutes(plan, selected.id, timer.day) : 0
  function save() {
    if (commit((p) => finishFocus(p, timer.id, Date.now(), now, selected?.id ?? null))) {
      back()
      toast(selected ? 'Focus and habit updated' : timer.minutes + ' minutes logged')
    }
  }
  function discard() {
    Alert.alert('Discard this session?', 'The timer will stop. No minutes will be recorded.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          if (commit((p) => cancelFocus(p, timer.id))) back()
        },
      },
    ])
  }
  return (
    <>
      <Card>
        <Txt style={[S.centered, S.eyebrow]} color={C.acid} bold size={12}>
          {!left ? 'SESSION COMPLETE' : paused ? 'PAUSED' : 'FOCUSING'}
        </Txt>
        <Txt bold size={20} style={S.centered}>
          {task.title}
        </Txt>
        <Display style={[S.centered, { color: C.acid }]} size={80} numberOfLines={1} adjustsFontSizeToFit>
          {duration(left)}
        </Display>
        <Bar rate={(1 - left / (timer.minutes * 60000)) * 100} />
        <Txt size={14} color={C.muted} style={S.centered}>
          {timer.minutes} min · {fullDate(timer.day)}
        </Txt>
        {left > 0 ? (
          <Button
            title={paused ? 'Resume focus' : 'Pause focus'}
            onPress={() =>
              commit((p) =>
                paused ? resumeFocus(p, Date.now(), timer.id) : pauseFocus(p, Date.now(), timer.id),
              )
            }
          />
        ) : (
          <>
            {!!choices.length && (
              <>
                <Txt bold>Also count toward</Txt>
                <View style={S.wrap}>
                  <Choice text="Task only" selected={!selected} onPress={() => choose(null)} />
                  {choices.map((h) => (
                    <Choice
                      key={h.id}
                      text={h.title}
                      selected={h.id === target}
                      onPress={() => choose(h.id)}
                    />
                  ))}
                </View>
              </>
            )}
            {selected && (
              <View style={S.tight}>
                <Txt bold size={15}>
                  {selected.title} · {fmt(current)} → {fmt(current + timer.minutes)} min
                </Txt>
                {prior > 0 && (
                  <Txt size={13} color={C.muted}>
                    {prior} min from previous focus sessions this day.
                  </Txt>
                )}
              </View>
            )}
            <Txt size={14} color={C.muted}>
              You can check off the task separately.
            </Txt>
            <Button title={'Log ' + timer.minutes + ' minutes'} onPress={save} />
          </>
        )}
        <Button title="Discard session" variant="secondary" onPress={discard} />
      </Card>
      <Button title="Back to tasks" variant="link" onPress={back} />
    </>
  )
}
