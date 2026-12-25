'use client'
import { MilestoneGoal, Milestones, RestLink } from './extras'
import { goalAmount, goalPace } from '../lib/core/activity'
import { promote } from '../lib/core/archive'
import { useState, type FormEvent } from 'react'
import { Archive } from 'lucide-react'
import {
  type Habit,
  type Item,
  uid,
  week,
  icons,
  sources,
  fmt,
  rounded,
  pct,
  total,
  fullDate,
  label,
  logHabit,
  streak,
  scheduleText,
  within,
} from '../lib/model'
import { useUI, Sheet, Bar, Art, Tabs, type Modal } from './ui'
import { dayNumFor } from '../lib/dates'
const kinds = ['Check-in', 'Daily count', 'Goal'] as const
const keys = ['check', 'count', 'total'] as const
const bounds = { min: '1900-01-01', max: '2199-12-31' }
const limits = { min: 0.001, max: 1e12, step: 0.001 }
export function HabitForm({ m }: { m: Extract<Modal, { type: 'habit' }> }) {
  const { s, update, d, now, open, toast, pilot, status } = useUI(),
    h = m.habit
  const year = Math.max(2027, Number(now.slice(0, 4)))
  const [form, set] = useState<Habit>(
    () =>
      h || {
        id: uid(),
        title: '',
        kind: m.kind || 'check',
        icon: m.kind === 'total' ? 'target' : 'star',
        start: m.kind === 'total' && now < '2027-01-01' ? '2027-01-01' : d,
        end: m.kind === 'total' ? year + '-12-31' : undefined,
        weekdays: week,
        unit: '',
        step: 1,
        target: 1,
        logs: {},
        archived: false,
        ...m.suggest,
      },
  )
  const [error, fail] = useState('')
  const [measure, setMeasure] = useState<'Number' | 'Milestones'>('Number')
  const patch = (a: Partial<Habit>) => set((prev) => ({ ...prev, ...a }))
  const goal = form.kind === 'total',
    steps = goal && (h ? h.milestoneGoal : measure === 'Milestones'),
    count = form.kind !== 'check' && !steps
  const src = sources(s).find((a) => a.id === form.linked)
  function changed(habits: Habit[]) {
    const live = habits.find((a) => a.id === form.id)
    if (!h) return !!live
    if (!live || live.archived || live.milestoneGoal !== h.milestoneGoal) return true
    return (
      h.milestoneGoal &&
      (live.title !== h.title ||
        live.notes !== h.notes ||
        live.icon !== h.icon ||
        live.start !== h.start ||
        live.end !== h.end)
    )
  }
  function save(e: FormEvent) {
    e.preventDefault()
    if (!form.title.trim()) return fail('Give it a name first.')
    if (!goal && !form.weekdays.length) return fail('Choose at least one day.')
    if (form.end && form.end < form.start) return fail('The end date must be on or after the start date.')
    if (count && !(form.target > 0 && form.step > 0)) return fail('Choose a positive target and increment.')
    if (steps && !pilot) return fail('Reopen the planner preview to create a milestone goal.')
    if (steps && s.version === 3 && status !== 'saved') return fail('Wait for sync, then try again.')
    const clean: Habit = {
      ...form,
      title: form.title.trim(),
      unit: steps ? 'milestones' : count ? form.unit.trim() || 'times' : '',
      target: count ? form.target : 1,
      step: count ? form.step : 1,
      linked: goal && !steps ? form.linked : undefined,
      weekdays: goal ? week : form.weekdays,
      ...(steps ? { milestoneGoal: true as const, logs: {} } : {}),
    }
    if (
      h &&
      Object.keys(h.logs).some((k) => h.logs[k] && !within(k, clean.start, clean.end)) &&
      !confirm(
        'Some logs will fall outside the updated dates. They will be retained but excluded from totals. Continue?',
      )
    )
      return
    if (
      !update((v) => {
        if (changed(v.habits)) return v
        return {
          ...(steps && v.version === 3 ? promote(v) : v),
          habits: h
            ? v.habits.map((a) => (a.id === h.id ? { ...clean, logs: a.logs } : a))
            : [...v.habits, clean],
        }
      })
    )
      return fail(
        steps
          ? 'Couldn’t save this goal. Check sync and reopen the latest version.'
          : 'Check your sync status. Unlink challenge credits before changing the unit, dates or progress source.',
      )
    open(
      steps && !h ? { type: 'planner', goalId: clean.id, day: now < clean.start ? clean.start : now } : null,
    )
    toast(
      (goal ? 'Goal' : 'Habit') +
        (h ? ' updated' : ' added') +
        (form.start > now ? ' · Starts ' + label(form.start) : ''),
    )
  }
  const archive = () => {
    if (
      !h ||
      !confirm(
        'Archive “' +
          h.title +
          '”? ' +
          (steps
            ? 'Linked tasks stay in your daily plan.'
            : 'Its logs are kept and you can restore it in Goals.'),
      )
    )
      return
    if (
      !update((s) =>
        changed(s.habits)
          ? s
          : {
              ...s,
              habits: s.habits.map((a) => (a.id === h.id ? { ...a, archived: true } : a)),
            },
      )
    )
      return fail('Couldn’t archive. Check sync and reopen the latest version.')
    open(null)
    toast('Moved to the archive')
  }
  return (
    <Sheet title={(h ? 'Edit ' : 'Add ') + (goal ? 'goal' : 'habit')}>
      <form className="stack" onSubmit={save}>
        {!h && (
          <Tabs
            choices={kinds}
            chosen={kinds[keys.indexOf(form.kind)]}
            onChange={(t) => {
              let k = keys[kinds.indexOf(t)]
              patch({
                kind: k,
                start: k === 'total' && now < '2027-01-01' ? '2027-01-01' : d,
                end: k === 'total' ? year + '-12-31' : undefined,
                linked: undefined,
              })
            }}
          />
        )}
        <label>
          {goal ? 'Goal' : 'Habit'} name
          <input
            data-focus
            required
            maxLength={120}
            placeholder={steps ? 'e.g. Publish my book' : goal ? 'e.g. Read 24 books' : 'e.g. Morning walk'}
            value={form.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        {pilot && goal && !h && (
          <div className="field" role="group" aria-label="Track progress by">
            Track progress by
            <Tabs
              choices={['Number', 'Milestones'] as const}
              chosen={measure}
              onChange={(value) => {
                fail('')
                setMeasure(value)
              }}
            />
          </div>
        )}
        {steps && (
          <div className="inset stack">
            <p>
              {h
                ? 'Each linked task counts as one milestone.'
                : 'Add your first milestone in Daily plan after creating this goal.'}{' '}
              All linked tasks count, even outside these dates.
            </p>
            {s.version === 3 && (
              <small>Saving upgrades your test record and keeps a recovery copy in Settings.</small>
            )}
          </div>
        )}
        {goal && !steps && (
          <label>
            Count progress from
            <select
              value={form.linked || ''}
              onChange={(e) => {
                const h = sources(s).find((a) => a.id === e.target.value)
                patch({ linked: h?.id, unit: h ? h.unit || 'times' : form.unit })
              }}
            >
              <option value="">Manual entries</option>
              {sources(s).map((h) => (
                <option value={h.id} key={h.id}>
                  {h.title}
                </option>
              ))}
            </select>
            {src && (
              <span>
                {src.id.startsWith('75:')
                  ? 'Counts official challenge days only. ' +
                    (src.id === '75:read'
                      ? 'Each reading check-in adds 10 pages.'
                      : src.id === '75:minutes'
                        ? 'Each workout adds 45 minutes.'
                        : '')
                  : 'Includes matching habit logs.'}{' '}
                You can also add manual entries.
              </span>
            )}
          </label>
        )}
        {count && (
          <div className="flex pair">
            <label>
              {goal ? 'Target' : 'Daily target'}
              <input
                required
                type="number"
                inputMode="decimal"
                {...limits}
                value={form.target || ''}
                onChange={(e) => patch({ target: Number(e.target.value) })}
              />
            </label>
            <label>
              Unit
              <input
                placeholder="miles, pages…"
                maxLength={24}
                readOnly={!!src}
                value={form.unit}
                onChange={(e) => patch({ unit: e.target.value })}
              />
            </label>
            {!goal && (
              <label>
                Increment
                <input
                  required
                  type="number"
                  {...limits}
                  inputMode="decimal"
                  value={form.step || ''}
                  onChange={(e) => patch({ step: Number(e.target.value) })}
                />
              </label>
            )}
          </div>
        )}
        {!goal && (
          <div className="field">
            Repeat
            <div className="weekday">
              {week.map((v, i) => (
                <button
                  key={v}
                  type="button"
                  aria-label={
                    ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i]
                  }
                  aria-pressed={form.weekdays.includes(v)}
                  onClick={() =>
                    patch({
                      weekdays: form.weekdays.includes(v)
                        ? form.weekdays.filter((x) => x !== v)
                        : [...form.weekdays, v],
                    })
                  }
                >
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'][i]}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex pair">
          <label>
            Starts
            <input
              type="date"
              required
              {...bounds}
              value={form.start}
              onChange={(e) => patch({ start: e.target.value })}
            />
          </label>
          <label>
            {goal ? 'Deadline' : 'Ends (optional)'}
            <input
              type="date"
              required={goal}
              {...bounds}
              value={form.end || ''}
              onChange={(e) => patch({ end: e.target.value || undefined })}
            />
          </label>
        </div>
        <div className="field">
          Icon
          <div className="picker">
            {icons.map((icon) => (
              <button
                key={icon}
                type="button"
                aria-label={icon}
                aria-pressed={form.icon === icon}
                onClick={() => patch({ icon })}
              >
                <Art icon={icon} />
              </button>
            ))}
          </div>
        </div>
        <label>
          {goal ? 'Plan' : 'Notes'} (optional)
          <input
            value={form.notes || ''}
            maxLength={500}
            placeholder={goal ? 'How will you get there?' : 'When or where?'}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </label>
        {h && !goal && <RestLink h={h} />}
        {h && !steps && (
          <small>Changes to dates, targets and weekdays apply to the entire habit history.</small>
        )}
        {error && (
          <p className="problem" role="alert">
            {error}
          </p>
        )}
        <button className="primary" type="submit">
          {h ? 'Save changes' : goal ? 'Create goal' : 'Create habit'}
        </button>
        {h && (
          <button className="secondary" type="button" onClick={archive}>
            <Archive size={17} />
            Archive {goal ? 'goal' : 'habit'}
          </button>
        )}
      </form>
    </Sheet>
  )
}
export function GoalDetail({ habit: h }: { habit: Habit }) {
  return h.milestoneGoal ? <MilestoneGoal id={h.id} /> : <NumberGoal habit={h} />
}
function NumberGoal({ habit: h }: { habit: Habit }) {
  const { s, now, d, open, update, toast } = useUI()
  const [day, select] = useState(
    within(d, h.start, h.end) && d <= now ? d : h.end && h.end < now ? h.end : now,
  )
  const [value, set] = useState(''),
    [edit, toggle] = useState(false)
  const credited = goalAmount(s, h.id, now)
  const done = total(h, s, now),
    current = h.logs[day] || 0,
    rate = pct(done, h.target)
  const source = sources(s).find((a) => a.id === h.linked)
  const left = h.end ? dayNumFor(now, h.end) : 0
  const entries = Object.keys(h.logs)
    .filter((k) => h.logs[k] > 0)
    .sort()
    .reverse()
  const save = (e: FormEvent) => {
    e.preventDefault()
    const n = rounded((edit ? 0 : current) + Number(value))
    if (!within(day, h.start, h.end) || day > now || !Number.isFinite(n) || n > 1e12) return
    update((v) => logHabit(v, day, h.id, n))
    open(null)
    toast('Goal progress saved')
  }
  return (
    <Sheet title={h.title}>
      <div className="line">
        <h3>
          {fmt(done)} / {fmt(h.target)} {h.unit}
        </h3>
        <em>{rate}%</em>
      </div>
      <Bar rate={rate} />
      <p>
        {rate === 100
          ? 'Target reached!'
          : now < h.start
            ? 'Starts ' + fullDate(h.start)
            : left > 0
              ? fmt(h.target - done) + ' ' + h.unit + ' to go · ' + left + ' days left'
              : 'Goal period ended'}
      </p>
      <Milestones h={h} />
      {source && <small>Includes logs from {source.title}.</small>}
      {credited > 0 && (
        <small>
          From challenges · {fmt(credited)} {h.unit}. Edit the original entry on Today.
        </small>
      )}
      {left > 0 && now >= h.start && rate < 100 && (
        <div className="inset stack">
          <h3>Weekly pace</h3>
          <p>
            Average {fmt(left > 7 ? goalPace(h.target - done, left, h.unit)! : h.target - done)} {h.unit}{' '}
            {left > 7 ? 'per week' : 'over the remaining days'} to finish by {fullDate(h.end!)}.
          </p>
        </div>
      )}
      {h.notes && <p>{h.notes}</p>}
      {now >= h.start && (
        <form className="stack inset" onSubmit={save}>
          <h3>Manual progress</h3>
          <label>
            Entry date
            <input
              type="date"
              required
              min={h.start}
              max={h.end && h.end < now ? h.end : now}
              value={day}
              onChange={(e) => {
                select(e.target.value)
                toggle(false)
                set('')
              }}
            />
          </label>
          <label>
            {edit ? 'Replacement amount' : 'Amount to add'} ({h.unit}){' '}
            <input
              type="number"
              placeholder="0"
              inputMode="decimal"
              {...limits}
              min={edit ? 0 : 0.001}
              max={edit ? 1e12 : 1e12 - current}
              required
              value={value}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          {current > 0 && (
            <label className="inline">
              <input
                type="checkbox"
                checked={edit}
                onChange={(e) => {
                  toggle(e.target.checked)
                  set(e.target.checked ? String(current) : '')
                }}
              />
              Replace the {fmt(current)} {h.unit} logged on this date
            </label>
          )}
          <button type="submit" className="primary">
            Save progress
          </button>
        </form>
      )}
      {!!entries.length && (
        <details>
          <summary>Manual entries</summary>
          {entries.map((k) => (
            <button
              key={k}
              className="row-link"
              onClick={() => {
                select(k)
                set(String(h.logs[k]))
                toggle(true)
              }}
            >
              {fullDate(k)}
              <b>
                {fmt(h.logs[k])} {h.unit}
              </b>
            </button>
          ))}
        </details>
      )}
      <button className="secondary" onClick={() => open({ type: 'habit', habit: h })}>
        Edit goal
      </button>
    </Sheet>
  )
}
export function Entry({ x }: { x: Item }) {
  const { change, open, s, d, now } = useUI()
  const [value, set] = useState(String(x.value))
  const locked = d > now || x.habit?.archived || x.run?.archived
  const submit = (n: number, rest = false) => {
    change(x, n, rest)
    open(null)
  }
  return (
    <Sheet title={x.title} sub={fullDate(d) + ' · ' + x.sub}>
      {x.habit && (
        <p>
          {streak(s, now, x.habit)} in a row · {scheduleText(x.habit)}
        </p>
      )}
      {x.count ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            submit(Number(value))
          }}
        >
          <label>
            Total for this date ({x.unit})
            <input
              type="number"
              inputMode="decimal"
              data-focus
              disabled={locked}
              required
              {...limits}
              min={0}
              value={value}
              onFocus={(e) => e.target.select()}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          {!locked && (
            <>
              <div className="flex">
                {[1, 2, 4].map((n) => (
                  <button
                    type="button"
                    key={n}
                    className="link"
                    onClick={() => set(String(rounded(Number(value) + x.step * n)))}
                  >
                    +{x.step * n} {x.unit}
                  </button>
                ))}
              </div>
              <button className="primary">Save amount</button>
            </>
          )}
        </form>
      ) : (
        !locked && (
          <button className="primary" onClick={() => submit(x.done ? 0 : 1)}>
            {x.done ? 'Undo completion' : 'Mark complete'}
          </button>
        )
      )}
      {x.canRest && !locked && !x.rest && (
        <button className="secondary" onClick={() => submit(0, true)}>
          Take weekly rest day
        </button>
      )}
      {x.habit && !x.habit.archived && (
        <button className="secondary" onClick={() => open({ type: 'habit', habit: x.habit })}>
          Edit habit
        </button>
      )}
    </Sheet>
  )
}
