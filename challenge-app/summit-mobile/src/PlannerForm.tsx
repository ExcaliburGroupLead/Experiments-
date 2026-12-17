import { useMemo, useState } from 'react'
import { Alert, Keyboard, Pressable, View } from 'react-native'
import { ArrowUp, Check, ChevronDown, Plus, Star, X } from 'lucide-react-native'
import { fullDate, uid } from '../lib/model'
import { putTask, removeTask, type DayTask } from '../lib/core/planner'
import {
  cadenceLabels,
  createSeries,
  editSeries,
  removableCount,
  removeSeries,
  type Cadence,
} from '../lib/core/series'
import { RepeatFields, schedule } from './Repeat'
import { Button, C, Card, DayField, Field, Txt, styles, useSummit } from './ui'
import { Choice, S, Tick, Tool, usePlanner } from './PlannerUI'

export function PlannerForm({
  draft,
  saved,
  close,
}: {
  draft: DayTask
  saved: (day: string) => void
  close: () => void
}) {
  const { now, s, toast } = useSummit()
  const { plan, commit } = usePlanner()
  const [task, set] = useState(draft)
  const [newStep, step] = useState('')
  const [goalsOpen, toggle] = useState(false)
  const [error, fail] = useState('')
  const [cadence, choose] = useState<Cadence>()
  const [count, change] = useState('4')
  const [following, extend] = useState(false)
  const preview = useMemo(() => schedule(task.day, now, cadence, count), [task.day, now, cadence, count])
  const active = plan.timer?.taskId === task.id
  const existing = plan.tasks.some((t) => t.id === task.id)
  const history = plan.sessions.some((t) => t.taskId === task.id)
  const changeable = !!draft.series && !draft.done && draft.day >= now && draft.series.date >= now
  const removable = changeable ? removableCount(plan, draft.id, now) : 0
  const protectedTask = history || active || draft.subtasks.some((step) => step.done)
  const later = removable > (protectedTask ? 0 : 1)
  const canExtend = later && task.day >= now
  const batch = following && canExtend
  const removalLabel = removable + ' unstarted task' + (removable === 1 ? '' : 's')
  const previous = plan.tasks.find((t) => t.day === task.day && t.main && t.id !== task.id)
  const goals = s.habits.filter((h) => h.kind === 'total' && (!h.archived || h.id === task.goalId))
  const linked = goals.find((h) => h.id === task.goalId)
  const patch = (fields: Partial<DayTask>) => {
    fail('')
    set((old) => ({ ...old, ...fields }))
  }
  const steps = task.subtasks
  function updateStep(idx: number, fields: Partial<DayTask['subtasks'][number]>) {
    patch({ subtasks: steps.map((x, i) => (i === idx ? { ...x, ...fields } : x)) })
  }
  function add() {
    const title = newStep.trim()
    if (!title || steps.length >= 20) return
    patch({ subtasks: [...steps, { id: uid(), title, done: false }] })
    step('')
  }
  function move(i: number) {
    const items = [...steps]
    const [item] = items.splice(i, 1)
    items.splice(i - 1, 0, item)
    patch({ subtasks: items })
  }
  function save() {
    Keyboard.dismiss()
    if (!task.title.trim()) return fail('Give this task a name.')
    if (task.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(task.time))
      return fail('Use a 24-hour time such as 15:00, or leave it blank.')
    if (steps.some((x) => !x.title.trim())) return fail('Name or remove each step.')
    if (cadence && steps.some((x) => x.done)) return fail('Uncheck each step before starting a series.')
    if (task.day > now && (task.done || steps.some((x) => x.done)))
      return fail('Uncheck completed items before moving them to a future date.')
    const clean = {
      ...task,
      title: task.title.trim(),
      tag: task.tag.trim().replace(/^#+/, ''),
      subtasks: steps.map((x) => ({ ...x, title: x.title.trim() })),
    }
    if (newStep.trim() && steps.length < 20)
      clean.subtasks.push({ id: uid(), title: newStep.trim(), done: false })
    if (preview.error) return
    if (
      commit((p) => {
        if (!existing && cadence) return createSeries(p, clean, now, cadence, Number(count), uid)
        return batch ? editSeries(p, clean, now) : putTask(p, clean, now)
      })
    ) {
      saved(task.day)
      toast(
        cadence
          ? Number(count) + ' tasks added'
          : batch
            ? 'Series updated'
            : existing
              ? 'Task updated'
              : 'Task added',
      )
    }
  }
  function removeFollowing() {
    Alert.alert(
      'Remove ' + removalLabel + '?',
      (protectedTask
        ? 'This task stays. Later unstarted tasks will be removed.'
        : 'This task and later unstarted tasks will be removed.') +
        ' Completed tasks, checked steps and focus history stay in your plan.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            if (
              commit((p) => {
                if (removableCount(p, draft.id, now) !== removable)
                  throw Error('This series changed. Reopen the task to confirm the count.')
                return removeSeries(p, draft.id, now)
              })
            ) {
              close()
              toast(removable + ' task' + (removable === 1 ? '' : 's') + ' removed')
            }
          },
        },
      ],
    )
  }
  function remove() {
    Alert.alert('Delete this task?', draft.title + ' and all its steps will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (commit((p) => removeTask(p, task.id))) {
            close()
            toast('Task removed')
          }
        },
      },
    ])
  }
  return (
    <>
      <Txt bold size={20}>
        {existing ? 'Edit task' : 'New task'}
      </Txt>
      <Field
        label="Task name"
        maxLength={120}
        value={task.title}
        onChangeText={(title) => patch({ title })}
      />
      {active ? (
        <Txt color={C.muted}>Finish or discard the focus session before changing the date.</Txt>
      ) : (
        <DayField
          label="Due date"
          value={task.day}
          onChange={(day) => {
            if (day < now) extend(false)
            patch({ day })
          }}
        />
      )}
      <View style={[styles.row, { alignItems: 'flex-start' }]}>
        <View style={S.flex}>
          <Field
            label="Time (24h)"
            value={task.time ?? ''}
            maxLength={5}
            placeholder="15:00"
            autoCorrect={false}
            keyboardType="numbers-and-punctuation"
            onChangeText={(text) => patch({ time: text || undefined })}
          />
        </View>
        <View style={S.flex}>
          <Field
            label="Tag"
            placeholder="Study"
            maxLength={30}
            value={task.tag}
            onChangeText={(tag) => patch({ tag })}
          />
        </View>
      </View>
      {!existing && (
        <RepeatFields cadence={cadence} choose={choose} count={count} change={change} preview={preview} />
      )}
      {draft.series && (
        <View style={S.stack}>
          <Txt size={14} bold color={C.acid}>
            {cadenceLabels[draft.series.cadence]} series
            {draft.series.date !== task.day ? ' · Originally ' + fullDate(draft.series.date) : ''}
          </Txt>
          {canExtend ? (
            <>
              <View style={S.wrap}>
                <Choice text="This task" selected={!batch} onPress={() => extend(false)} />
                <Choice text="This and following" selected={batch} onPress={() => extend(true)} />
              </View>
              <Txt size={13} color={C.muted}>
                {batch
                  ? 'Name, time, priority, tag and goal changes carry over to later unstarted tasks. Dates, steps and main choices stay separate.'
                  : 'Changes apply to this task only.'}
              </Txt>
            </>
          ) : (
            <Txt size={13} color={C.muted}>
              Changes apply to this task only.
            </Txt>
          )}
        </View>
      )}
      <View style={S.stack}>
        <Txt bold size={14}>
          Priority
        </Txt>
        <View style={S.wrap}>
          {(['low', 'normal', 'high'] as const).map((x) => (
            <Choice
              text={x[0].toUpperCase() + x.slice(1)}
              key={x}
              selected={task.priority === x}
              onPress={() => patch({ priority: x })}
            />
          ))}
        </View>
      </View>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.main }}
        accessibilityLabel="Main task for this day"
        style={({ pressed }) => [
          styles.card,
          styles.row,
          task.main && { borderColor: C.acid + '77' },
          pressed && S.pressed,
        ]}
        onPress={() => patch({ main: !task.main })}
      >
        <Star size={20} color={task.main ? C.acid : C.muted} />
        <View style={[S.flex, S.tight]}>
          <Txt bold>Main task for this day</Txt>
          {cadence && task.main && (
            <Txt size={13} color={C.muted}>
              Repeats on later days that have no main task.
            </Txt>
          )}
          {!!previous && (
            <Txt size={13} color={C.muted}>
              {task.main ? 'Replaces ' : 'Current pick · '}
              {previous.title}
            </Txt>
          )}
        </View>
        {task.main && <Check color={C.acid} size={19} />}
      </Pressable>
      {!!goals.length && (
        <View style={S.stack}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: goalsOpen }}
            onPress={() => toggle(!goalsOpen)}
            style={[styles.line, styles.field]}
          >
            <View style={[S.flex, S.tight]}>
              <Txt size={14} bold>
                Goal milestone
              </Txt>
              <Txt size={14} color={linked ? C.acid : C.muted}>
                {linked?.title ?? 'Choose a goal'}
              </Txt>
            </View>
            <ChevronDown color={C.muted} size={18} />
          </Pressable>
          {goalsOpen && (
            <View style={S.wrap}>
              <Choice
                text="None"
                selected={!linked}
                onPress={() => {
                  patch({ goalId: undefined })
                  toggle(false)
                }}
              />
              {goals.map((g) => (
                <Choice
                  key={g.id}
                  text={g.title}
                  selected={g === linked}
                  onPress={() => {
                    patch({ goalId: g.id })
                    toggle(false)
                  }}
                />
              ))}
            </View>
          )}
          {linked && (
            <Txt color={C.muted} size={13}>
              {linked.milestoneGoal
                ? cadence
                  ? 'Each task counts as a separate milestone.'
                  : 'Complete this task to advance the goal.'
                : 'Completing this step leaves the goal’s numeric total unchanged.'}
            </Txt>
          )}
        </View>
      )}
      <Card>
        <View style={styles.line}>
          <Txt bold>Steps</Txt>
          <Txt size={13} color={C.muted}>
            {steps.length} / 20
          </Txt>
        </View>
        {!!cadence && steps.length > 0 && (
          <Txt size={13} color={C.muted}>
            Each task starts with unchecked steps.
          </Txt>
        )}
        {steps.map((x, i) => (
          <View key={x.id} style={[S.tight, i > 0 && S.divider]}>
            <Field
              label={'Step ' + (i + 1)}
              maxLength={120}
              value={x.title}
              onChangeText={(title) => updateStep(i, { title })}
            />
            <View style={[styles.row, S.edge]}>
              <Tick
                disabled={(task.day > now || !!cadence) && !x.done}
                checked={x.done}
                text={'Complete step ' + (i + 1)}
                onPress={() => updateStep(i, { done: !x.done })}
              />
              <Txt color={C.muted} size={14} style={S.flex}>
                {x.done ? 'Done' : 'Open'}
              </Txt>
              {i > 0 && (
                <Tool icon={ArrowUp} label={'Move step ' + (i + 1) + ' up'} quiet onPress={() => move(i)} />
              )}
              <Tool
                icon={X}
                label={'Remove step ' + (i + 1)}
                quiet
                onPress={() => patch({ subtasks: steps.filter((v) => v.id !== x.id) })}
              />
            </View>
          </View>
        ))}
        {steps.length < 20 && (
          <View style={[styles.row, { alignItems: 'flex-end' }]}>
            <View style={S.flex}>
              <Field
                label="New step"
                value={newStep}
                maxLength={120}
                onChangeText={step}
                placeholder="Break it down"
                onSubmitEditing={add}
                returnKeyType="done"
              />
            </View>
            <Tool icon={Plus} active disabled={!newStep.trim()} label="Add step" onPress={add} />
          </View>
        )}
      </Card>
      {!!error && (
        <Txt color={C.red} accessibilityLiveRegion="polite">
          {error}
        </Txt>
      )}
      <Button
        title={
          cadence && !preview.error
            ? 'Create ' + Number(count) + ' tasks'
            : batch
              ? 'Save changes to series'
              : existing
                ? 'Save task'
                : 'Create task'
        }
        disabled={!!preview.error}
        onPress={save}
      />
      <Button title="Cancel" variant="secondary" onPress={close} />
      {existing &&
        (active || history ? (
          <Txt size={14} color={C.muted}>
            {active
              ? 'Discard the active timer to remove this task.'
              : 'This task is kept with its focus history.'}
          </Txt>
        ) : (
          <Button
            title={draft.series ? 'Delete this task only' : 'Delete task'}
            variant="danger"
            onPress={remove}
          />
        ))}
      {later && <Button title={'Remove ' + removalLabel} variant="danger" onPress={removeFollowing} />}
    </>
  )
}
