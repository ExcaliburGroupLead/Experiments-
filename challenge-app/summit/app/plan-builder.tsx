'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Footprints,
  LockKeyhole,
  Plus,
  Scan,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { addDays } from '../lib/dates'
import { fullDate, label, range, uid, week } from '../lib/model'
import {
  clonePlan,
  freezePlan,
  planError,
  template,
  type Attempt,
  type Plan,
  type Task,
} from '../lib/core/plan'
import { due } from '../lib/core/score'
import styles from './plan-builder.module.css'

type BuilderProps = {
  draft?: Plan
  onStart: (a: Attempt) => void
  onCancel: () => void
  now: string
  cutoff: number
  willUpgrade?: boolean
}

const choices = [
  ['walk28', 'Walk 30 minutes on any 3 days each week.', Footprints],
  ['read30', 'Read at least 10 pages every day.', BookOpen],
  ['focus14', 'Focus for 25 minutes each weekday.', Scan],
] as const satisfies ReadonlyArray<readonly [string, string, LucideIcon]>
const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function blankTask(): Task {
  const id = uid()
  return {
    id,
    title: '',
    metric: id,
    kind: 'check',
    target: 1,
    unit: '',
    required: true,
    schedule: { kind: 'daily' },
  }
}
function blank(): Plan {
  return { id: uid(), title: '', days: 14, edition: 1, miss: 'continue', tasks: [blankTask()] }
}
function rule(t: Task) {
  const s = t.schedule
  const cadence =
    s.kind === 'daily'
      ? 'Every day'
      : s.kind === 'quota'
        ? s.days + (s.days === 1 ? ' day' : ' days') + ' per 7 days'
        : week
            .filter((x) => s.days.includes(x))
            .map((x) => days[x].slice(0, 3))
            .join(', ') || 'Choose weekdays'
  const amount = t.kind === 'check' ? 'Check-in' : (t.target || '–') + ' ' + t.unit
  return [amount, cadence, t.required ? '' : 'Optional'].filter(Boolean).join(' · ')
}
function missPolicy(p: Plan) {
  return p.miss === 'restart'
    ? 'Confirming a missed requirement means starting a fresh attempt to finish.'
    : 'Keep going after a miss. Your final score shows what you completed.'
}

function Picker({ choose, cancel }: { choose: (p: Plan) => void; cancel: () => void }) {
  return (
    <>
      <button type="button" className="primary" onClick={() => choose(blank())}>
        <Plus size={18} /> Start from scratch
      </button>
      <h3>Choose a template</h3>
      <div className={styles.list}>
        {choices.map(([id, hint, Icon]) => {
          const p = template(id)
          return (
            <button type="button" key={id} className={styles.choice} onClick={() => choose(p)}>
              <span className={styles.symbol}>
                <Icon size={22} />
              </span>
              <span className={styles.info}>
                <b>{p.title}</b>
                <small>{hint}</small>
              </span>
              <ChevronRight size={19} />
            </button>
          )
        })}
      </div>
      <details>
        <summary>Customize 75 Hard or 75 Soft</summary>
        <p>
          These modified copies use a simple photo check-in or a daily workout without a rest allowance. Your
          original challenge stays intact.
        </p>
        {(['hard75', 'soft75'] as const).map((id) => (
          <button
            type="button"
            className="row-link"
            key={id}
            onClick={() => choose(clonePlan(template(id), uid()))}
          >
            Modify {template(id).title} <ChevronRight size={17} />
          </button>
        ))}
      </details>
      <button type="button" className="secondary" onClick={cancel}>
        Cancel
      </button>
    </>
  )
}

function TaskFields({
  task: t,
  patch,
  remove,
}: {
  task: Task
  patch: (delta: Partial<Task>) => void
  remove?: () => void
}) {
  const s = t.schedule
  return (
    <div className={styles.fields}>
      <label>
        Task name
        <input
          required
          maxLength={120}
          placeholder="e.g. Practice guitar"
          value={t.title}
          onChange={(e) => patch({ title: e.target.value, metric: uid() })}
        />
      </label>
      <label>
        Track by
        <select
          value={t.kind}
          onChange={(e) => {
            const kind = e.target.value as Task['kind']
            patch({
              kind,
              metric: uid(),
              unit: kind === 'duration' ? 'min' : kind === 'count' ? 'times' : '',
              target: kind === 'duration' ? 5 : 1,
            })
          }}
        >
          <option value="check">Check-in</option>
          <option value="duration">Minutes</option>
          <option value="count">Amount</option>
        </select>
      </label>
      {t.kind !== 'check' && (
        <div className="flex pair">
          <label>
            {t.kind === 'duration' ? 'Minutes' : 'Target'}
            <input
              type="number"
              required
              min={0.001}
              max={1e12}
              step="any"
              inputMode="decimal"
              value={t.target || ''}
              onChange={(e) => patch({ target: Number(e.target.value) })}
            />
          </label>
          {t.kind === 'count' && (
            <label>
              Unit
              <input
                required
                maxLength={24}
                placeholder="pages, reps…"
                value={t.unit}
                onChange={(e) => patch({ unit: e.target.value, metric: uid() })}
              />
            </label>
          )}
        </div>
      )}
      <label>
        Schedule
        <select
          value={s.kind}
          onChange={(e) =>
            patch({
              schedule:
                e.target.value === 'daily'
                  ? { kind: 'daily' }
                  : e.target.value === 'weekdays'
                    ? { kind: 'weekdays', days: [1, 2, 3, 4, 5] }
                    : { kind: 'quota', days: 3 },
            })
          }
        >
          <option value="daily">Every day</option>
          <option value="weekdays">Specific weekdays</option>
          <option value="quota">Weekly quota</option>
        </select>
      </label>
      {s.kind === 'weekdays' && (
        <div className="weekday" role="group" aria-label="Choose weekdays">
          {week.map((day) => {
            const on = s.days.includes(day)
            return (
              <button
                type="button"
                key={day}
                aria-pressed={on}
                aria-label={days[day]}
                onClick={() =>
                  patch({
                    schedule: {
                      kind: 'weekdays',
                      days: on ? s.days.filter((x) => x !== day) : [...s.days, day],
                    },
                  })
                }
              >
                {days[day].slice(0, 2)}
              </button>
            )
          })}
        </div>
      )}
      {s.kind === 'quota' && (
        <label>
          Days per week
          <select
            value={s.days}
            onChange={(e) => patch({ schedule: { kind: 'quota', days: Number(e.target.value) } })}
          >
            {range(7).map((i) => (
              <option key={i} value={i + 1}>
                {i + 1} of 7 days
              </option>
            ))}
          </select>
          <span>Each date counts once. Weeks begin on Day 1 of this challenge.</span>
        </label>
      )}
      <div className="line">
        <label className="inline">
          <input
            type="checkbox"
            checked={t.required}
            onChange={(e) => patch({ required: e.target.checked })}
          />
          Required
        </label>
        {remove && (
          <button
            type="button"
            className={styles.remove}
            onClick={remove}
            aria-label={'Remove ' + (t.title || 'task')}
          >
            <Trash2 size={16} /> Remove
          </button>
        )}
      </div>
    </div>
  )
}

function Review({
  a,
  edit,
  save,
  willUpgrade,
}: {
  a: Attempt
  edit: () => void
  save: () => void
  willUpgrade: boolean
}) {
  const p = a.plan
  const usesQuota = p.tasks.some((t) => t.schedule.kind === 'quota')
  return (
    <>
      <div className={styles.finish}>
        <small>
          {p.days} {p.days === 1 ? 'day' : 'days'} · {p.miss === 'restart' ? 'Strict' : 'Flexible'}
        </small>
        <h3>{p.title}</h3>
        <span>
          {fullDate(a.start)} – {fullDate(a.lastDay)}
        </span>
      </div>
      <div className={styles.list}>
        {p.tasks.map((t) => (
          <div className={styles.rule} key={t.id}>
            <b>{t.title}</b>
            <small>{rule(t)}</small>
          </div>
        ))}
      </div>
      <div>
        <h3>{p.days < 7 ? 'Your schedule' : 'Your first week'}</h3>
        <div className={styles.preview}>
          {range(Math.min(7, p.days)).map((i) => {
            const d = addDays(a.start, i)
            const ids = due(a, d)
            const tasks = p.tasks.filter((t) => ids.includes(t.id))
            const fixed = tasks.filter((t) => t.required && t.schedule.kind !== 'quota').length
            const flex = tasks.some((t) => t.required && t.schedule.kind === 'quota')
            const status = fixed ? String(fixed) : flex ? 'Flex' : tasks.length ? 'Extra' : 'Off'
            return (
              <div key={d} aria-label={fullDate(d) + ' · ' + (fixed ? fixed + ' due' : status)}>
                <small>{label(d, { weekday: 'short' })}</small>
                <b>{Number(d.slice(-2))}</b>
                <span className={fixed || flex ? 'accent' : ''}>{status}</span>
              </div>
            )
          })}
        </div>
        <small>
          {usesQuota ? 'Choose any days within each seven-day block for weekly tasks. ' : ''}
          {p.tasks.some((t) => t.required && t.schedule.kind !== 'quota')
            ? 'Numbers show required tasks due that day.'
            : ''}
        </small>
      </div>
      <p>{missPolicy(p)} Starting locks these rules for this attempt.</p>
      <div className={styles.notice}>
        <LockKeyhole size={17} />
        <p>
          Your check-ins stay private.
          {willUpgrade
            ? ' Starting saves a recovery copy and upgrades this account. Only compatible Summit apps will be able to open it.'
            : ''}
        </p>
      </div>
      <button type="button" className="primary" onClick={save}>
        Start challenge <ArrowRight size={17} />
      </button>
      <button type="button" className="secondary" onClick={edit}>
        Edit plan
      </button>
    </>
  )
}

export function PlanBuilder({ draft, now, cutoff, onCancel, onStart, willUpgrade = true }: BuilderProps) {
  const [plan, setPlan] = useState<Plan | null>(() => (draft ? clonePlan(draft, uid()) : null))
  const [start, setStart] = useState(now)
  const [review, setReview] = useState<Attempt | null>(null)
  const [open, expand] = useState(-1)
  const [error, fail] = useState('')
  const top = useRef<HTMLHeadingElement>(null)
  const step = review ? 3 : plan ? 2 : 1
  useEffect(() => {
    const el = top.current
    el?.closest('dialog')?.scrollTo({ top: 0 })
    el?.focus({ preventScroll: true })
  }, [step])
  const preset = choices.some(([id]) => id === plan?.id)
  function patch(delta: Partial<Plan>) {
    if (!plan) return
    const next = preset ? { ...clonePlan(plan, uid()), title: plan.title } : plan
    setPlan({ ...next, ...delta })
    fail('')
  }
  function inspect(e: FormEvent) {
    e.preventDefault()
    if (!plan) return
    const bad = plan.tasks.findIndex(
      (t) =>
        !t.title.trim() ||
        !t.target ||
        t.target < 0 ||
        t.target > 1e12 ||
        (t.kind === 'count' && !t.unit.trim()) ||
        (t.schedule.kind === 'weekdays' && !t.schedule.days.length),
    )
    if (bad !== -1) {
      expand(bad)
      return fail('Complete the name, target and schedule for task ' + (bad + 1) + '.')
    }
    if (!plan.title.trim()) return fail('Give your challenge a name.')
    if (!plan.tasks.some((t) => t.required)) return fail('Mark at least one task as required.')
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      setReview(freezePlan(plan, start, uid(), zone, cutoff))
      fail('')
    } catch (err) {
      fail(planError(err))
    }
  }
  const fixDays =
    plan?.tasks.some((t) => t.schedule.kind === 'quota') && plan.days % 7 !== 0
      ? Math.min(364, Math.max(7, Math.ceil(plan.days / 7) * 7))
      : 0
  return (
    <>
      <div className={styles.steps}>
        <h3 data-focus tabIndex={-1} ref={top}>
          <span className="accent">{'0' + step}</span> / 03 ·{' '}
          {step === 1 ? 'Choose' : step === 2 ? 'Customize' : 'Review'}
        </h3>
        <div aria-hidden>
          {range(3).map((i) => (
            <i key={i} data-on={i < step} />
          ))}
        </div>
      </div>
      {review ? (
        <Review
          a={review}
          willUpgrade={willUpgrade}
          edit={() => setReview(null)}
          save={() => onStart(review)}
        />
      ) : plan ? (
        <form className="stack" onSubmit={inspect}>
          <label>
            {preset ? 'Template' : 'Custom challenge'} name
            <input
              required
              maxLength={120}
              placeholder="e.g. Two weeks of guitar"
              value={plan.title}
              onChange={(e) => patch({ title: e.target.value })}
            />
          </label>
          <div className={styles.dates}>
            <label>
              Start date
              <input
                type="date"
                required
                min="1900-01-01"
                max="2199-12-31"
                value={start}
                onChange={(e) => {
                  setStart(e.target.value)
                  fail('')
                }}
              />
            </label>
            <label>
              Days
              <input
                type="number"
                required
                min={1}
                max={365}
                step={1}
                inputMode="numeric"
                value={plan.days || ''}
                onChange={(e) => patch({ days: Number(e.target.value) })}
              />
            </label>
          </div>
          {fixDays > 0 && (
            <p className="problem">
              Weekly quotas need whole weeks.{' '}
              <button type="button" className="link" onClick={() => patch({ days: fixDays })}>
                Use {fixDays} days
              </button>
            </p>
          )}
          <label>
            If I miss a requirement
            <select value={plan.miss} onChange={(e) => patch({ miss: e.target.value as Plan['miss'] })}>
              <option value="continue">Keep going</option>
              <option value="restart">Restart from Day 1</option>
            </select>
            <span>{missPolicy(plan)}</span>
          </label>
          <div className="line">
            <h3>Tasks</h3>
            <small>{plan.tasks.length} / 12</small>
          </div>
          <div className={styles.list}>
            {plan.tasks.map((task, i) => (
              <div className={styles.task} key={task.id}>
                <button
                  type="button"
                  className={styles.summary}
                  aria-expanded={open === i}
                  onClick={() => expand(open === i ? -1 : i)}
                >
                  <em>{String(i + 1).padStart(2, '0')}</em>
                  <span className={styles.info}>
                    <b>{task.title || 'New task'}</b>
                    <small>{rule(task)}</small>
                  </span>
                  <ChevronDown size={18} />
                </button>
                {open === i && (
                  <TaskFields
                    task={task}
                    patch={(data) =>
                      patch({ tasks: plan.tasks.map((t, j) => (j === i ? { ...t, ...data } : t)) })
                    }
                    remove={
                      plan.tasks.length === 1
                        ? undefined
                        : () => {
                            patch({ tasks: plan.tasks.filter((_, j) => i !== j) })
                            expand(Math.min(i, plan.tasks.length - 2))
                          }
                    }
                  />
                )}
              </div>
            ))}
          </div>
          {plan.tasks.length < 12 && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                patch({ tasks: [...plan.tasks, blankTask()] })
                expand(plan.tasks.length)
              }}
            >
              <Plus size={18} /> Add task
            </button>
          )}
          {error && (
            <p role="alert" className="problem">
              {error}
            </p>
          )}
          <button className="primary" disabled={fixDays > 0}>
            Review challenge <ArrowRight size={17} />
          </button>
          <button
            type="button"
            className="secondary"
            onClick={
              draft
                ? onCancel
                : () => {
                    setPlan(null)
                    setStart(now)
                    expand(0)
                    fail('')
                  }
            }
          >
            {draft ? 'Cancel' : 'Back to templates'}
          </button>
        </form>
      ) : (
        <Picker
          choose={(p) => {
            setPlan(p)
            expand(p.title ? -1 : 0)
          }}
          cancel={onCancel}
        />
      )}
    </>
  )
}
