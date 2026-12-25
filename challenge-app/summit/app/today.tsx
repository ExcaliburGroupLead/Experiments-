'use client'
import { RestStrip } from './extras'
import { PlannerCard } from './planner'
import { PlanPanel } from './plan-panel'
import { useState } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Minus,
  Flame,
  Timer,
  ImagePlus,
  Check,
  Flag,
  Pencil,
  Ellipsis,
  Zap,
  CircleCheckBig,
} from 'lucide-react'
import {
  type Item,
  type Run,
  type Habit,
  historyItems,
  historySummary,
  label,
  fullDate,
  definition,
  runStats,
  streak,
  fmt,
  weekDays,
  pct,
  total,
} from '../lib/model'
import { addDays } from '../lib/dates'
import { useUI, Art, Checkmark, Bar, Ring, Tabs } from './ui'
import { milestones } from '../lib/core/planning'

function Hero({ run: r }: { run: Run }) {
  const { d, now, open, pick } = useUI()
  const def = definition(r)
  const { day, practice, strict, win, ended, done } = runStats(r, d)
  const { fail } = runStats(r, now)
  return (
    <div>
      <button className="hero panel" onClick={() => open({ type: 'challenge', run: r })}>
        <span className="tag">
          {practice ? <Zap size={14} fill="currentColor" /> : <Flag size={14} fill="currentColor" />}
          {practice
            ? d < (r.practice || r.startDate)
              ? 'Scheduled'
              : 'Practice mode'
            : win
              ? 'Completed'
              : ended
                ? 'Attempt ended'
                : d > now
                  ? 'Upcoming'
                  : strict
                    ? 'Challenge active'
                    : 'Flexible mode'}
        </span>
        <span className="hero-title">{def.name}</span>
        <span className="hero-meta">
          {practice ? (
            <>
              Starts {fullDate(r.startDate)}
              <i />{' '}
              <b>
                {1 - day} day{day === 0 ? '' : 's'} to go
              </b>
            </>
          ) : (
            <>
              Day {Math.min(day, 75)} of 75
              <i />
              <b>{done} completed</b>
            </>
          )}
        </span>
        <span className="hero-action">
          Challenge details <ChevronRight size={16} />
        </span>
      </button>
      {fail && strict && d === now && (
        <div className="warn">
          Day {fail} is incomplete. Correct a missing log or restart for a strict finish.
          <div className="flex">
            <button onClick={() => pick(addDays(r.startDate, fail - 1))}>Review day</button>
            <button onClick={() => open({ type: 'challenge', run: r })}>Restart</button>
          </div>
        </div>
      )}
    </div>
  )
}
function Score() {
  const { d, now, s } = useUI(),
    { rate, done, n } = historySummary(s, d),
    count = streak(s, d > now ? now : d)
  return (
    <section className="panel score">
      <h2>{s.challenges ? 'Daily checklist' : 'Daily progress'}</h2>
      <div className="score-layout">
        <Ring rate={rate} n={n}>
          <strong>
            {rate}
            <small>%</small>
          </strong>
          <span>Complete</span>
        </Ring>
        <div className="score-values">
          <div>
            <span>
              <CircleCheckBig /> Habits done
            </span>
            <strong>
              {done} <small>/ {n}</small>
            </strong>
          </div>
          <div>
            <span>
              <Flame /> Day streak
            </span>
            <strong>
              {count} <small>{count === 1 ? 'day' : 'days'}</small>
            </strong>
          </div>
        </div>
      </div>
    </section>
  )
}
function TaskRow({ item: x }: { item: Item }) {
  const { change, open, now, d, photos } = useUI()
  const locked = d > now || x.run?.archived || x.habit?.archived
  const picture = x.task === 'photo',
    timer = x.task?.startsWith('workout'),
    image = picture && photos[x.run!.id + ':' + d]
  const toggle = () => {
    if (!locked) change(x, x.done ? 0 : x.target)
  }
  const details = () => {
    if (picture) open({ type: 'photo', item: x })
    else if (x.count || x.canRest || x.habit) open({ type: 'entry', item: x })
    else if (timer) open({ type: 'timer', item: x })
    else toggle()
  }
  return (
    <div className={'task' + (x.done ? ' done' : '')}>
      <button
        className="task-main"
        onClick={details}
        disabled={locked && !picture && !x.habit && !x.count && !timer}
      >
        <Art icon={x.icon} />
        <span>
          <b>{x.title}</b>
          <small>{x.rest ? 'Rest day' : x.sub}</small>
          {x.count && <Bar rate={pct(x.value, x.target)} />}
        </span>
      </button>
      <div className="tools">
        {x.count && (
          <div className="counter">
            <button
              className="step"
              aria-label={'Subtract ' + x.step + ' ' + x.unit}
              disabled={locked || x.value <= 0}
              onClick={() => change(x, Math.max(0, x.value - x.step))}
            >
              <Minus size={16} />
            </button>
            <button className="amount" aria-label={'Edit ' + x.title + ' amount'} onClick={details}>
              {fmt(x.value)}{' '}
              <span>
                / {fmt(x.target)} {x.unit}
              </span>
            </button>
            <button
              className="step"
              aria-label={'Add ' + x.step + ' ' + x.unit}
              disabled={locked}
              onClick={() => change(x, x.value + x.step)}
            >
              <Plus size={16} />
            </button>
          </div>
        )}
        {timer && !locked && (
          <button
            className="mini"
            title="Workout timer"
            aria-label={x.title + ' timer'}
            onClick={() => open({ type: 'timer', item: x })}
          >
            <Timer size={18} />
          </button>
        )}
        {picture && (
          <button className="mini" aria-label="Progress photo options" onClick={details}>
            {image ? <img src={image} alt="Progress" /> : <ImagePlus size={18} />}
          </button>
        )}
        {x.habit && !locked && !x.count && (
          <button
            className="mini"
            aria-label={'Edit ' + x.title}
            onClick={() => open({ type: 'habit', habit: x.habit })}
          >
            <Ellipsis size={18} />
          </button>
        )}
        <button
          className="mark"
          role="checkbox"
          aria-checked={x.done}
          aria-label={x.title + (x.count ? ' · full target' : '')}
          onClick={toggle}
          disabled={locked}
        >
          <Checkmark done={x.done} />
        </button>
      </div>
    </div>
  )
}
function Checklist() {
  const { s, d, now, open } = useUI()
  const [filter, set] = useState<'All' | 'To do' | 'Done'>('All')
  const list = historyItems(s, d)
  const filtered = list.filter((x) => filter === 'All' || x.done === (filter === 'Done'))
  const groups = [
    ...s.runs
      .filter((r) => filtered.some((t) => t.run === r))
      .map((r) => ({
        name: definition(r).name + (r.archived ? ' · Archived · Read only' : ''),
        id: r.id,
        archived: r.archived,
      })),
    ...(filtered.some((x) => x.habit) ? [{ name: 'Personal habits', id: '', archived: false }] : []),
  ]
  return (
    <section className="panel checklist">
      <div className="line">
        <h2>Daily checklist</h2>
        <Tabs choices={['All', 'To do', 'Done'] as const} chosen={filter} onChange={set} />
      </div>
      {d > now && <p className="hint">Preview only. Check-ins open on {label(d)}.</p>}
      {!filtered.length && (
        <div className="empty">
          {list.length
            ? filter === 'Done'
              ? 'No completed habits yet.'
              : 'All done for the day.'
            : 'No habits scheduled for this date.'}
          {list.length ? (
            <button className="link" onClick={() => set('All')}>
              Show all
            </button>
          ) : (
            <button className="link" onClick={() => open({ type: 'habit' })}>
              Add a habit
            </button>
          )}
        </div>
      )}
      {groups.map((g) => (
        <div key={g.id}>
          {(groups.length > 1 || !g.id || g.archived) && <div className="caption group">{g.name}</div>}
          {filtered
            .filter((x) => (x.run?.id || '') === g.id)
            .map((x) => (
              <TaskRow item={x} key={x.key} />
            ))}
        </div>
      ))}
      <button className="task-add" onClick={() => open({ type: 'habit' })}>
        <Plus size={18} /> Add personal habit
      </button>
    </section>
  )
}
function Week() {
  const { now, d, pick, s, go } = useUI()
  const days = weekDays(d)
  const marks = days.map((day) => historySummary(s, day))
  const n = marks.reduce((n, m, i) => (days[i] <= now ? n + m.n : n), 0),
    done = marks.reduce((n, m, i) => (days[i] <= now ? n + m.done : n), 0)
  return (
    <section className="panel week">
      <div className="line">
        <h2>{days.includes(now) ? 'This week' : label(days[0]) + ' – ' + label(days[6])}</h2>
        <div className="flex pair">
          <button className="icon" aria-label="Previous week" onClick={() => pick(addDays(d, -7))}>
            <ChevronLeft size={18} />
          </button>
          <button className="icon" aria-label="Next week" onClick={() => pick(addDays(d, 7))}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="days">
        {days.map((day, i) => (
          <button
            key={day}
            aria-pressed={day === d}
            className={day === now ? 'actual' : ''}
            onClick={() => pick(day)}
            aria-label={fullDate(day) + ', ' + marks[i].rate + '%'}
          >
            <small>{label(day, { weekday: 'narrow' })}</small>
            <b>{Number(day.slice(-2))}</b>
            <i
              className={marks[i].full ? 'filled' : ''}
              style={{ '--p': marks[i].rate + '%' } as React.CSSProperties}
            >
              {marks[i].full && <Check size={12} strokeWidth={3} />}
            </i>
          </button>
        ))}
      </div>
      <div className="line small">
        <span>{n ? done + ' of ' + n + ' habits done' : 'No habits due yet'}</span>
        <button className="link" onClick={() => go('Calendar')}>
          Calendar <CalendarDays size={15} />
        </button>
      </div>
    </section>
  )
}
export function GoalLine({ h }: { h: Habit }) {
  const { s, open, now } = useUI()
  const steps = h.milestoneGoal ? milestones(s, h.id) : undefined
  const num = steps?.done ?? total(h, s, now),
    target = steps?.count ?? h.target,
    rate = pct(num, target)
  return (
    <button className="goal-line" onClick={() => open({ type: 'goal', habit: h })}>
      <Art icon={h.icon} />
      <div>
        <div className="line">
          <b>{h.title}</b>
          <em>{rate}%</em>
        </div>
        <Bar rate={rate} />
        <small>
          {steps && !target
            ? 'Add a milestone'
            : fmt(num) + ' / ' + fmt(target) + ' ' + (steps && target === 1 ? 'milestone' : h.unit)}
          {h.end ? ' · ' + (h.end < now ? 'Ended ' : 'By ') + label(h.end) : ''}
        </small>
      </div>
    </button>
  )
}
export function Suggestions() {
  const { open, pilot } = useUI()
  const suggest: Partial<Habit>[] = [
    { title: 'Read 24 books', unit: 'books', icon: 'book', target: 24 },
    { title: 'Run 500 miles', unit: 'miles', icon: 'outside', target: 500 },
  ]
  return (
    <>
      <p>
        {pilot
          ? 'Track a number or build a goal from milestones in your daily plan.'
          : 'Set a target for the year. Try a starting point or create your own.'}
      </p>
      <div className="suggestions">
        {suggest.map((h) => (
          <button key={h.title} onClick={() => open({ type: 'habit', kind: 'total', suggest: h })}>
            <Plus size={14} />
            {h.title}
          </button>
        ))}
      </div>
    </>
  )
}
function GoalsQuick() {
  const { s, open, go } = useUI()
  const goals = s.habits.filter((h) => !h.archived && h.kind === 'total')
  return (
    <section className="panel goal-box">
      <div className="line">
        <h2>
          {goals.some((h) => h.start > '2027-12-31' || (h.end && h.end < '2027-01-01'))
            ? 'My goals'
            : '2027 goals'}
        </h2>
        <button className="icon" aria-label="Add goal" onClick={() => open({ type: 'habit', kind: 'total' })}>
          <Plus size={21} />
        </button>
      </div>
      {goals.length ? (
        <>
          {goals.slice(0, 3).map((h) => (
            <GoalLine key={h.id} h={h} />
          ))}
          <button className="link" onClick={() => go('Goals')}>
            All goals <ChevronRight size={15} />
          </button>
        </>
      ) : (
        <Suggestions />
      )}
    </section>
  )
}
function NoteQuick() {
  const { s, d, open } = useUI()
  const journal = s.journal[d]
  return (
    <section className="panel quick-note">
      <div className="line">
        <h2>Daily reflection</h2>
        <button className="icon" aria-label="Write a reflection" onClick={() => open({ type: 'journal' })}>
          <Pencil size={17} />
        </button>
      </div>
      <button onClick={() => open({ type: 'journal' })}>
        {journal?.note ||
          (journal?.rating
            ? journal.rating + '/10'
            : journal?.mood
              ? 'Mood recorded'
              : 'How did today feel?')}
      </button>
    </section>
  )
}
export function Today() {
  const { s, d, now, open } = useUI()
  const runs = s.runs.filter((r) => !r.archived)
  return (
    <div className="dashboard">
      <div className="heros">
        {runs.length ? (
          runs.map((r, i) =>
            i === 0 ? (
              <Hero key={r.id} run={r} />
            ) : (
              <button
                key={r.id}
                className="panel line second-run"
                onClick={() => open({ type: 'challenge', run: r })}
              >
                <b>{definition(r).name}</b>
                <small>
                  {fullDate(r.startDate)} · {runStats(r, d).done} / 75 days
                </small>
                <ChevronRight size={18} />
              </button>
            ),
          )
        ) : (
          <button className="hero panel" onClick={() => open({ type: 'challenge' })}>
            <span className="tag">
              <Flag size={14} />
              New attempt
            </span>
            <span className="hero-title">75 Hard</span>
            <span className="hero-action">
              Start a challenge <ChevronRight size={16} />
            </span>
          </button>
        )}
      </div>
      <Score />
      <div className="stack">
        <PlannerCard />
        <RestStrip />
        <PlanPanel mode="today" />
        <Checklist />
      </div>
      <aside>
        <Week />
        <GoalsQuick />
        {d <= now && <NoteQuick />}
      </aside>
    </div>
  )
}
