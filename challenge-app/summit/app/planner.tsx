'use client'

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowUp,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CirclePlus,
  Flag,
  ListChecks,
  Pencil,
  Plus,
  Repeat2,
  SlidersHorizontal,
  Timer,
  Trash2,
  X,
} from 'lucide-react'
import {
  emptyPlanner,
  focusMinutes,
  parseQuick,
  plannerError,
  putTask,
  removeTask,
  tasksFor,
  type DayTask,
  type Planner,
} from '../lib/core/planner'
import { savePlanner } from '../lib/core/planning'
import {
  cadenceLabels,
  createSeries,
  editSeries,
  removableCount,
  removeSeries,
  repeatDates,
  type Cadence,
} from '../lib/core/series'
import { taskCalendar } from '../lib/core/calendar'
import { download } from '../lib/photos'
import { addDays } from '../lib/dates'
import { fullDate, label, localDay, uid } from '../lib/model'
import { Sheet, useUI } from './ui'
import { Clock, FocusSetup, ActiveFocus } from './planner-focus'
import styles from './planner.module.css'

export type WritePlan = (change: (p: Planner) => Planner) => boolean
type Draft = { task: DayTask; original?: DayTask }
const bounds = { min: '1900-01-01', max: '2199-12-31' }
function ordered(tasks: DayTask[]) {
  return tasks
    .slice()
    .sort((a, b) => a.day.localeCompare(b.day) || (a.time || '99').localeCompare(b.time || '99'))
}
function until(day: string, now: string) {
  return day === now ? 'Today' : day === addDays(now, 1) ? 'Tomorrow' : label(day)
}
function timeLabel(time: string) {
  const [hour, minute] = time.split(':').map(Number)
  return (
    (hour % 12 || 12) + (minute ? ':' + String(minute).padStart(2, '0') : '') + (hour < 12 ? ' AM' : ' PM')
  )
}
function byId(p: Planner, task: DayTask) {
  const found = p.tasks.find((t) => t.id === task.id)
  if (!found || JSON.stringify(found) !== JSON.stringify(task))
    throw Error('This task changed elsewhere. Reopen it to edit the latest copy.')
  return found
}

function seriesSnapshot(p: Planner | undefined, id: string) {
  return JSON.stringify(p?.tasks.filter((t) => t.series?.id === id))
}

export function PlannerCard() {
  const { s, pilot, now, d, open } = useUI()
  if (!pilot) return null
  const p = s.planner ?? emptyPlanner()
  const tasks = tasksFor(p, d)
  const timer = p.timer
  const first = timer ? p.tasks.find((t) => t.id === timer.taskId) : tasks.find((t) => !t.done)
  const pending = p.tasks.filter((t) => !t.done && t.day < now).length
  const minutes = p.sessions.reduce((sum, x) => sum + (x.day === d ? x.minutes : 0), 0)
  const details = [
    tasks.length ? tasks.filter((t) => t.done).length + ' of ' + tasks.length + ' done' : '',
    minutes ? minutes + ' min focused' : '',
    pending ? pending + ' overdue' : '',
  ].filter(Boolean)
  const heading = timer
    ? timer.runningSince === undefined
      ? 'Focus paused'
      : 'Focus timer'
    : first?.main
      ? 'Main task'
      : 'Daily plan'
  return (
    <button
      className={'panel ' + styles.card}
      onClick={() => open({ type: 'planner', day: timer?.day ?? d })}
    >
      <span className={styles.badge}>{timer ? <Timer /> : first?.main ? <Flag /> : <ListChecks />}</span>
      <span className={styles.title}>
        <span className={styles.eyebrow}>{heading}</span>
        <b>{first?.title ?? (tasks.length ? 'All tasks done' : 'Add a task')}</b>
        {details.length > 0 && <small>{details.join(' · ')}</small>}
      </span>
      {timer ? (
        <strong className={styles.counter}>
          <Clock timer={timer} />
        </strong>
      ) : first || tasks.length ? (
        <ChevronRight size={18} />
      ) : (
        <Plus size={21} />
      )}
    </button>
  )
}

function TaskEditor({
  draft,
  write,
  cancel,
  saved,
}: {
  draft: Draft
  write: WritePlan
  cancel: () => void
  saved: (day: string) => void
}) {
  const { s, now } = useUI()
  const [task, edit] = useState(draft.task)
  const [confirm, ask] = useState<'single' | 'series' | null>(null)
  const [cadence, repeat] = useState<Cadence | ''>('')
  const [count, setCount] = useState('4')
  const [following, setFollowing] = useState(false)
  const { original } = draft
  const [openedSeries] = useState(() => original?.series && seriesSnapshot(s.planner, original.series.id))
  const keep = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (confirm) keep.current?.focus()
  }, [confirm])
  function requireCurrentSeries(p: Planner) {
    if (!original?.series || openedSeries !== seriesSnapshot(p, original.series.id)) {
      throw Error('This series changed. Reopen the task to review the latest version.')
    }
  }
  const schedule = useMemo(() => {
    if (!cadence) return
    if (!task.day || task.day < now) return { error: 'Choose a start date today or later.' }
    try {
      const dates = repeatDates(task.day, cadence, Number(count))
      return { dates }
    } catch (e) {
      return { error: plannerError(e) }
    }
  }, [task.day, cadence, count, now])
  const goals = s.habits.filter((h) => h.kind === 'total' && (!h.archived || h.id === task.goalId))
  const linked = goals.find((h) => h.id === task.goalId)
  const main = s.planner?.tasks.find((t) => t.day === task.day && t.main && task.id !== t.id)
  const locked = s.planner?.timer?.taskId === task.id
  const hasHistory = s.planner?.sessions.some((x) => x.taskId === task.id)
  const futureSeries =
    original?.series && !original.done && original.day >= now && original.series.date >= now
  const removable = futureSeries && s.planner ? removableCount(s.planner, original.id, now) : 0
  const protectedTask = locked || hasHistory || original?.done || original?.subtasks.some((x) => x.done)
  const hasFollowing = removable > (protectedTask ? 0 : 1)
  const shared = hasFollowing && task.day >= now && following
  const patch = (changes: Partial<DayTask>) => edit((t) => ({ ...t, ...changes }))
  const steps = task.subtasks
  function submit(e: FormEvent) {
    e.preventDefault()
    if (schedule?.error || confirm) return
    if (
      write((p) => {
        if (original) byId(p, original)
        if (shared) requireCurrentSeries(p)
        const clean = {
          ...task,
          title: task.title.trim(),
          tag: task.tag.trim(),
          subtasks: steps.map((x) => ({ ...x, title: x.title.trim() })),
        }
        if (cadence) return createSeries(p, clean, now, cadence, Number(count), uid)
        return shared ? editSeries(p, clean, now) : putTask(p, clean, now)
      })
    )
      saved(task.day)
  }
  return (
    <form className={styles.stack} onSubmit={submit}>
      <button className={styles.back} type="button" onClick={cancel}>
        <ArrowLeft size={16} />
        Back to plan
      </button>
      <label>
        Task name
        <input
          required
          maxLength={120}
          value={task.title}
          onChange={(e) => patch({ title: e.target.value })}
        />
      </label>
      <div className={styles.pair}>
        <label>
          Due date
          <input
            type="date"
            {...bounds}
            required
            disabled={locked}
            value={task.day}
            onChange={(e) => {
              if (e.target.value < now) setFollowing(false)
              patch({ day: e.target.value })
            }}
          />
        </label>
        <label>
          Time (optional)
          <input
            type="time"
            value={task.time ?? ''}
            onChange={(e) => patch({ time: e.target.value || undefined })}
          />
        </label>
      </div>
      {!original && (
        <div className={styles.repeat}>
          <div className={styles.pair}>
            <label>
              Repeat
              <select
                aria-label="Repeat"
                value={cadence}
                onChange={(e) => repeat(e.target.value as Cadence | '')}
              >
                <option value="">Doesn’t repeat</option>
                {Object.entries(cadenceLabels).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
            {cadence && (
              <label>
                Occurrences
                <input
                  required
                  type="number"
                  inputMode="numeric"
                  min={2}
                  max={365}
                  step={1}
                  value={count}
                  onChange={(e) => setCount(e.target.value)}
                  aria-invalid={!!schedule?.error}
                />
              </label>
            )}
          </div>
          {schedule && (
            <small role="status">
              {schedule.dates ? (
                <>
                  <Repeat2 size={15} />
                  <em>{schedule.dates.length} tasks</em> including this one, ending{' '}
                  {fullDate(schedule.dates.at(-1)!)}.
                  {task.main && ' Later dates keep any existing main task.'}
                </>
              ) : (
                <span className="problem">{schedule.error}</span>
              )}
            </small>
          )}
        </div>
      )}
      <div className={styles.pair}>
        <label>
          Priority
          <select
            value={task.priority}
            onChange={(e) => patch({ priority: e.target.value as DayTask['priority'] })}
          >
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
          </select>
        </label>
        <label>
          Tag
          <input
            placeholder="e.g. Work"
            maxLength={30}
            value={task.tag}
            onChange={(e) => patch({ tag: e.target.value })}
          />
        </label>
      </div>
      <label className="inline">
        <input type="checkbox" checked={task.main} onChange={(e) => patch({ main: e.target.checked })} />
        Main task for the day
      </label>
      {main && task.main && <small>“{main.title}” will stay on the list as a regular task.</small>}
      {goals.length > 0 && (
        <label>
          Goal milestone
          <select
            aria-label="Goal milestone"
            value={task.goalId ?? ''}
            onChange={(e) => patch({ goalId: e.target.value || undefined })}
          >
            <option value="">No linked goal</option>
            {goals.map((h) => (
              <option key={h.id} value={h.id}>
                {h.title}
              </option>
            ))}
          </select>
          {linked && (
            <span>
              {linked.milestoneGoal
                ? cadence
                  ? 'Each occurrence counts as a separate milestone.'
                  : 'Checking off this task completes one milestone.'
                : 'Checking off a milestone leaves the goal’s numeric total unchanged.'}
            </span>
          )}
        </label>
      )}
      <div className={styles.steps}>
        <h3>Subtasks</h3>
        {steps.map((sub, i) => (
          <div className={styles.step} key={sub.id}>
            <input
              required
              maxLength={120}
              aria-label={'Subtask ' + (i + 1)}
              placeholder={'Step ' + (i + 1)}
              value={sub.title}
              onChange={(e) =>
                patch({ subtasks: steps.map((x) => (x.id === sub.id ? { ...x, title: e.target.value } : x)) })
              }
            />
            {i > 0 && (
              <button
                type="button"
                className="icon"
                aria-label={'Move subtask ' + (i + 1) + ' up'}
                onClick={() => {
                  const reordered = steps.slice()
                  reordered.splice(i - 1, 2, steps[i], steps[i - 1])
                  patch({ subtasks: reordered })
                }}
              >
                <ArrowUp size={17} />
              </button>
            )}
            <button
              type="button"
              className="icon"
              aria-label={'Remove subtask ' + (i + 1)}
              onClick={() => patch({ subtasks: steps.filter((x) => x.id !== sub.id) })}
            >
              <X size={17} />
            </button>
          </div>
        ))}
        {steps.length < 20 && (
          <button
            type="button"
            className={styles.back}
            onClick={() => patch({ subtasks: [...steps, { id: uid(), title: '', done: false }] })}
          >
            <CirclePlus size={16} />
            Add subtask
          </button>
        )}
      </div>
      {original?.series && (
        <div className={styles.repeat}>
          <small>
            <Repeat2 size={15} />
            <em>{cadenceLabels[original.series.cadence]}</em> ·{' '}
            {original.series.date !== task.day && 'Originally '}
            {fullDate(original.series.date)}
          </small>
          {hasFollowing && task.day >= now && (
            <>
              <div className={styles.presets} role="group" aria-label="Apply changes to">
                <button type="button" aria-pressed={!shared} onClick={() => setFollowing(false)}>
                  This task
                </button>
                <button type="button" aria-pressed={shared} onClick={() => setFollowing(true)}>
                  This and following
                </button>
              </div>
              {shared && (
                <small>
                  Changes to the name, time, priority, tag and goal also apply to later tasks you haven’t
                  started. Dates, subtasks and main task choices stay individual.
                </small>
              )}
            </>
          )}
        </div>
      )}
      <button className="primary" disabled={!!schedule?.error || !!confirm}>
        {original
          ? 'Save changes'
          : schedule?.dates
            ? 'Create ' + schedule.dates.length + ' tasks'
            : 'Add task'}
      </button>
      {original && (
        <>
          {(locked || hasHistory) && (
            <small>
              {locked
                ? 'Finish or discard the running timer before moving or deleting this task.'
                : 'This task keeps its logged focus history and cannot be deleted.'}
            </small>
          )}
          {confirm ? (
            <div className={styles.stack}>
              <p>
                {confirm === 'series'
                  ? 'Delete ' +
                    removable +
                    ' unstarted ' +
                    (removable === 1 ? 'task' : 'tasks') +
                    ' from this occurrence onward? Earlier tasks and any progress will stay in your history.'
                  : 'Delete this task and its subtasks?'}
              </p>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  if (
                    write((p) => {
                      const id = byId(p, original).id
                      if (confirm === 'single') return removeTask(p, id)
                      requireCurrentSeries(p)
                      if (removable !== removableCount(p, id, now))
                        throw Error('The series changed. Review the remaining tasks and try again.')
                      return removeSeries(p, id, now)
                    })
                  )
                    cancel()
                }}
              >
                Delete permanently
              </button>
              <button ref={keep} type="button" className="secondary" onClick={() => ask(null)}>
                {confirm === 'series' ? 'Keep tasks' : 'Keep task'}
              </button>
            </div>
          ) : (
            <div className={styles.deleteOptions}>
              {!locked && !hasHistory && (
                <button type="button" className={styles.remove} onClick={() => ask('single')}>
                  <Trash2 size={16} />
                  {original.series ? 'Delete this task' : 'Delete task'}
                </button>
              )}
              {hasFollowing && (
                <button type="button" className={styles.remove} onClick={() => ask('series')}>
                  <Trash2 size={16} />
                  Delete {removable} unstarted {removable === 1 ? 'task' : 'tasks'}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </form>
  )
}

type Actions = {
  write: WritePlan
  edit: (d: Draft) => void
  focus: (id: string) => void
  move: (day: string) => void
}
function TaskRow({
  p,
  t,
  actions,
  showDay = false,
}: {
  p: Planner
  t: DayTask
  actions: Actions
  showDay?: boolean
}) {
  const { now, s, toast } = useUI()
  const timed = !!t.time && !t.done && t.day >= now
  const [expanded, show] = useState(false)
  const tomorrow = addDays(now, 1)
  const goal = s.habits.find((h) => h.id === t.goalId)
  const active = t.id === p.timer?.taskId
  const minutes = focusMinutes(p, t.id)
  const detail = [
    showDay ? label(t.day) : '',
    t.time ? timeLabel(t.time) : '',
    t.series ? cadenceLabels[t.series.cadence] : '',
    t.priority === 'normal' ? '' : t.priority === 'high' ? 'High priority' : 'Low priority',
    t.tag ? '#' + t.tag.replace(/^#/, '') : '',
    minutes ? minutes + ' min focused' : '',
    t.subtasks.length ? t.subtasks.filter((x) => x.done).length + '/' + t.subtasks.length + ' steps' : '',
  ].filter(Boolean)
  const patch = (data: Partial<DayTask>) => actions.write((v) => putTask(v, { ...byId(v, t), ...data }, now))
  function move(day: string) {
    if (patch({ day, main: false })) actions.move(day)
  }
  function exportTask() {
    try {
      download(
        'Summit-' + t.day + '-' + t.time?.replace(':', '') + '.ics',
        taskCalendar(t, new Date()),
        'text/calendar;charset=utf-8',
      )
    } catch {
      toast('Couldn’t download the calendar file. Check the task time and try again.')
    }
  }
  return (
    <article className={styles.item} data-main={t.main}>
      <div className={styles.row}>
        <button
          type="button"
          className={styles.toggle}
          aria-label={(t.done ? 'Reopen ' : 'Complete ') + t.title}
          aria-pressed={t.done}
          disabled={t.day > now}
          onClick={() => patch({ done: !t.done })}
        >
          <span>{t.done && <Check size={16} strokeWidth={3} />}</span>
        </button>
        <button
          type="button"
          aria-expanded={expanded}
          className={styles.expand}
          onClick={() => show(!expanded)}
        >
          <span className={styles.title}>
            {t.main && (
              <span className={styles.eyebrow}>
                <Flag size={12} />
                Main task
              </span>
            )}
            <b data-done={t.done}>{t.title}</b>
            {detail.length > 0 && <small>{detail.join(' · ')}</small>}
            {goal && <small className={styles.goal}>{goal.title}</small>}
          </span>
          <ChevronDown size={16} />
        </button>
        {t.day === now && !t.done && !p.timer && (
          <button
            type="button"
            aria-label={'Focus on ' + t.title}
            className={styles.play}
            onClick={() => actions.focus(t.id)}
          >
            <Timer size={19} />
          </button>
        )}
      </div>
      {expanded && (
        <div className={styles.expandBody}>
          {t.subtasks.map((sub) => (
            <label key={sub.id} className="inline">
              <input
                type="checkbox"
                disabled={t.day > now}
                checked={sub.done}
                onChange={() =>
                  patch({ subtasks: t.subtasks.map((x) => (x.id === sub.id ? { ...x, done: !x.done } : x)) })
                }
              />
              {sub.title}
            </label>
          ))}
          <div className={styles.actions}>
            <button type="button" onClick={() => actions.edit({ task: t, original: t })}>
              <Pencil size={15} />
              Edit
            </button>
            {!active && !t.done && (
              <button type="button" onClick={() => move(t.day === now ? tomorrow : now)}>
                <CalendarDays size={15} />
                {t.day === now ? 'Move to tomorrow' : 'Move to today'}
              </button>
            )}
            {timed && (
              <button type="button" onClick={exportTask}>
                <CalendarDays size={15} />
                Download calendar file (.ics)
              </button>
            )}
          </div>
          {timed && (
            <small>
              Import a copy with the title and local time. Your calendar controls the 10-minute reminder.
              Changes won’t sync.
            </small>
          )}
        </div>
      )}
    </article>
  )
}

// Only render a page at a time. A single daily series may add 365 dates
// to Upcoming and again to the milestones list for the selected goal.
function TaskGroup({
  title,
  list,
  p,
  actions,
}: {
  title: string
  list: DayTask[]
  p: Planner
  actions: Actions
}) {
  const [limit, setLimit] = useState(12)
  return (
    <details>
      <summary>
        {title} · {list.length}
      </summary>
      {ordered(list)
        .slice(0, limit)
        .map((t) => (
          <TaskRow key={t.id} t={t} p={p} actions={actions} showDay />
        ))}
      {list.length > limit && (
        <button className={styles.back} type="button" onClick={() => setLimit((n) => n + 24)}>
          Show {Math.min(24, list.length - limit)} more
        </button>
      )}
    </details>
  )
}

export function PlannerSheet({ goalId, day: openedDay }: { goalId?: string; day?: string }) {
  const { s, now, d, pilot, status, update } = useUI()
  const p = s.planner ?? emptyPlanner()
  const [day, selectDay] = useState(openedDay ?? d)
  const [quick, type] = useState('')
  const [draft, setDraft] = useState<Draft>()
  const [focus, setFocus] = useState<string>()
  const [error, fail] = useState('')
  const pane = useRef<HTMLDivElement>(null)
  const alert = useRef<HTMLParagraphElement>(null)
  const goal = s.habits.find((h) => h.id === goalId && !h.archived && h.kind === 'total')
  const selected = p.tasks.find((t) => t.id === focus)
  const tomorrow = addDays(now, 1)
  const tasks = tasksFor(p, day)
  const ms = p.tasks.filter((t) => goal && t.goalId === goal.id && t.day !== day)
  const overdue = p.tasks.filter((t) => !t.done && t.day < now && t.day !== day)
  const upcoming = p.tasks.filter((t) => !t.done && t.day > now && t.day !== day)
  const amount = p.sessions.reduce((n, e) => n + (e.day === day ? e.minutes : 0), 0)
  const pendingUpgrade = s.version === 3
  const parsed = parseQuick(quick, day, now)
  const preview = parsed.title !== quick.trim().replace(/\s+/g, ' ')
  const summary = amount
    ? amount + ' min focused'
    : tasks.length
      ? tasks.filter((t) => t.done).length + ' of ' + tasks.length + ' done'
      : 'No tasks yet'
  useEffect(() => {
    pane.current?.closest('dialog')?.scrollTo({ top: 0 })
  }, [draft, focus, day, p.timer?.id])
  useEffect(() => {
    if (error) alert.current?.scrollIntoView({ block: 'nearest' })
  }, [error])
  function write(change: (live: Planner) => Planner) {
    try {
      if (pendingUpgrade && status !== 'saved') throw Error('Wait for sync to finish, then save again.')
      if (
        !update((before) => {
          if (localDay(before.rollover) !== now)
            throw Error('A new day started. Check the date and try again.')
          return savePlanner(before, change(before.planner ?? emptyPlanner()))
        })
      )
        throw Error('Unable to save. Check your sync status and try again.')
      fail('')
      return true
    } catch (e) {
      fail(plannerError(e))
      return false
    }
  }
  function back() {
    setDraft(undefined)
    setFocus(undefined)
    fail('')
  }
  function move(date: string) {
    back()
    selectDay(date)
  }
  function changeView(date: string) {
    if (date >= bounds.min && date <= bounds.max) move(date)
  }
  const actions: Actions = {
    write,
    edit: (d) => {
      fail('')
      setDraft(d)
    },
    focus: (id) => {
      fail('')
      setFocus(id)
    },
    move,
  }
  function makeTask(): DayTask {
    return {
      id: uid(),
      ...parsed,
      done: false,
      main: false,
      tag: '',
      priority: 'normal',
      subtasks: [],
      goalId: goal?.id,
    }
  }
  function create(details: boolean) {
    try {
      const task = makeTask()
      if (details) return actions.edit({ task })
      if (write((v) => putTask(v, task, now))) {
        type('')
        move(task.day)
      }
    } catch (e) {
      fail(plannerError(e))
    }
  }
  if (!pilot)
    return (
      <Sheet title="Daily plan">
        <p>Planning is unavailable in this preview.</p>
      </Sheet>
    )
  return (
    <Sheet title="Daily plan">
      <div ref={pane} className={styles.stack}>
        {pendingUpgrade && (
          <small className={styles.upgrade}>
            Your first save keeps a v3 backup and upgrades your tracker. Reopen it here or in a newer version.
          </small>
        )}
        {error && (
          <p ref={alert} className="problem" role="alert">
            {error}
          </p>
        )}
        {draft ? (
          <TaskEditor
            draft={draft}
            cancel={back}
            write={write}
            saved={(date) => {
              if (!draft.original) type('')
              move(date)
            }}
          />
        ) : selected && !p.timer ? (
          <FocusSetup task={selected} write={write} back={back} />
        ) : (
          <>
            {p.timer && <ActiveFocus key={p.timer.id} timer={p.timer} write={write} />}
            <div className={styles.calendar}>
              <button type="button" aria-pressed={day === now} onClick={() => move(now)}>
                Today
              </button>
              <button type="button" aria-pressed={day === tomorrow} onClick={() => move(tomorrow)}>
                Tomorrow
              </button>
              <label className={styles.date} data-custom={day !== now && day !== tomorrow}>
                <CalendarDays size={16} />
                {label(day)}
                <input
                  type="date"
                  aria-label="Plan date"
                  value={day}
                  {...bounds}
                  onChange={(e) => changeView(e.target.value)}
                />
              </label>
            </div>
            {goal && (
              <small>
                New tasks will be milestones for <em>{goal.title}</em>.
              </small>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                create(false)
              }}
            >
              <div className={styles.quick}>
                <input
                  autoComplete="off"
                  aria-label="New task"
                  placeholder="Read tomorrow at 7am"
                  value={quick}
                  maxLength={160}
                  onChange={(e) => type(e.target.value)}
                />
                <button type="submit" aria-label="Add task" disabled={!quick.trim()}>
                  <Plus size={20} />
                </button>
              </div>
              <div className={styles.tail}>
                <small role="status">
                  {preview ? (
                    <span className={styles.when}>
                      {parsed.title || 'Add a name'} · {until(parsed.day, now)}
                      {parsed.time && ' · ' + timeLabel(parsed.time)}
                    </span>
                  ) : (
                    summary
                  )}
                </small>
                <button type="button" className={styles.back} onClick={() => create(true)}>
                  <SlidersHorizontal size={15} />
                  Add details
                </button>
              </div>
            </form>
            <div className={styles.tasks}>
              <h3>{fullDate(day)}</h3>
              {tasks.length ? (
                tasks.map((t) => <TaskRow key={t.id} p={p} t={t} actions={actions} />)
              ) : (
                <p>Type a task and time, or use Add details for repeat schedules, priorities and subtasks.</p>
              )}
            </div>
            {goal && ms.length > 0 && (
              <TaskGroup title="Other milestones" list={ms} p={p} actions={actions} />
            )}
            {overdue.length > 0 && <TaskGroup title="Overdue" list={overdue} p={p} actions={actions} />}
            {upcoming.length > 0 && <TaskGroup title="Upcoming" list={upcoming} p={p} actions={actions} />}
            {amount > 0 && (
              <details>
                <summary>Focus log · {amount} min</summary>
                {p.sessions
                  .filter((x) => x.day === day)
                  .map((x) => (
                    <div key={x.id} className={styles.log}>
                      <b>{p.tasks.find((t) => t.id === x.taskId)?.title}</b>
                      <em>{x.minutes} min</em>
                      {x.habitId && <small>{s.habits.find((h) => h.id === x.habitId)?.title}</small>}
                    </div>
                  ))}
              </details>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}
