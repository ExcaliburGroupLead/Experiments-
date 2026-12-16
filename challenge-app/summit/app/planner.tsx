'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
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
  const [confirm, ask] = useState(false)
  const { original } = draft
  const goals = s.habits.filter((h) => h.kind === 'total' && (!h.archived || h.id === task.goalId))
  const main = s.planner?.tasks.find((t) => t.day === task.day && t.main && task.id !== t.id)
  const locked = s.planner?.timer?.taskId === task.id
  const hasHistory = s.planner?.sessions.some((x) => x.taskId === task.id)
  const patch = (changes: Partial<DayTask>) => edit((t) => ({ ...t, ...changes }))
  const steps = task.subtasks
  function submit(e: FormEvent) {
    e.preventDefault()
    if (
      write((p) => {
        if (original) byId(p, original)
        return putTask(
          p,
          {
            ...task,
            title: task.title.trim(),
            tag: task.tag.trim(),
            subtasks: steps.map((x) => ({ ...x, title: x.title.trim() })),
          },
          now,
        )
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
            onChange={(e) => patch({ day: e.target.value })}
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
          <select value={task.goalId ?? ''} onChange={(e) => patch({ goalId: e.target.value || undefined })}>
            <option value="">No linked goal</option>
            {goals.map((h) => (
              <option key={h.id} value={h.id}>
                {h.title}
              </option>
            ))}
          </select>
          {task.goalId && <span>Checking off a milestone leaves the goal’s numeric total unchanged.</span>}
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
      <button className="primary">{original ? 'Save changes' : 'Add task'}</button>
      {original &&
        (locked || hasHistory ? (
          <small>
            {locked
              ? 'Finish or discard the running timer before moving or deleting this task.'
              : 'This task keeps its logged focus history and cannot be deleted.'}
          </small>
        ) : confirm ? (
          <div className={styles.stack}>
            <p>Delete this task and its subtasks?</p>
            <button
              type="button"
              className="danger"
              onClick={() => {
                if (write((p) => removeTask(p, byId(p, original).id))) cancel()
              }}
            >
              Delete permanently
            </button>
            <button type="button" className="secondary" onClick={() => ask(false)}>
              Keep task
            </button>
          </div>
        ) : (
          <button type="button" className={styles.remove} onClick={() => ask(true)}>
            <Trash2 size={16} />
            Delete task
          </button>
        ))}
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
  const rows = (list: DayTask[], showDay = false) =>
    list.map((t) => <TaskRow key={t.id} p={p} t={t} actions={actions} showDay={showDay} />)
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
                      {until(parsed.day, now)}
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
                rows(tasks)
              ) : (
                <p>Type a task and time, or use Add details for a main task, priority or subtasks.</p>
              )}
            </div>
            {goal && ms.length > 0 && (
              <details>
                <summary>Other milestones · {ms.length}</summary>
                {rows(ordered(ms), true)}
              </details>
            )}
            {overdue.length > 0 && (
              <details>
                <summary>Overdue · {overdue.length}</summary>
                {rows(ordered(overdue), true)}
              </details>
            )}
            {upcoming.length > 0 && (
              <details>
                <summary>Upcoming · {upcoming.length}</summary>
                {rows(ordered(upcoming), true)}
              </details>
            )}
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
