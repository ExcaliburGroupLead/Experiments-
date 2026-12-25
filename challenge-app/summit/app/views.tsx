'use client'
import { Agenda } from './agenda'
import { monthAgenda, taskCount } from '../lib/core/agenda'
import calendarCss from './agenda.module.css'
import { YearView } from './year-view'
import { Rewards } from './rewards'
import { VisionCard } from './vision'
import { Recap, NotesCard } from './extras'
import { PlanPanel } from './plan-panel'
import { useMemo, useState } from 'react'
import { planDetail, planInsights, plansInRange, scoreCaption } from '../lib/core/insights'
import {
  ChevronRight,
  ChevronLeft,
  Plus,
  Flag,
  PenLine,
  NotebookPen,
  ImagePlus,
  RotateCcw,
} from 'lucide-react'
import { type Tab, useUI, Bar, Tabs, Art, moods, feels } from './ui'
import { GoalLine, Suggestions } from './today'
import {
  type Habit,
  range,
  label,
  pct,
  fullDate,
  hasPartialHistory,
  historyItems,
  historySummary,
  fmt,
  definition,
  runStats,
  streak,
  scheduleText,
  weekDays,
} from '../lib/model'
import { addDays, toDateKey, dayNumFor } from '../lib/dates'

function PartialHistory() {
  return <p className="hint">Partial history · For attempts without an end date, only logged days count.</p>
}

function CalendarView() {
  const { s, d, now, pick } = useUI()
  const [month, set] = useState(d.slice(0, 7) + '-01')
  const shift = (n: number) => {
    const date = new Date(month + 'T12:00:00')
    date.setMonth(date.getMonth() + n)
    set(toDateKey(date))
  }
  const start = weekDays(month)[0]
  const next = addDays(month, 32).slice(0, 7) + '-01'
  const days = range(Math.ceil((dayNumFor(start, next) - 1) / 7) * 7).map((i) => addDays(start, i))
  const plans = plansInRange(s.challenges, month, addDays(next, -1))
  const agenda = useMemo(() => monthAgenda(s.planner, month, now), [s.planner, month, now])
  return (
    <section className="panel stack calendar">
      <div className="line">
        <h2>{label(month, { month: 'long', year: 'numeric' })}</h2>
        <div className="flex pair">
          <button className="icon" aria-label="Previous month" onClick={() => shift(-1)}>
            <ChevronLeft size={20} />
          </button>
          <button className="link" onClick={() => set(now.slice(0, 7) + '-01')}>
            Today
          </button>
          <button className="icon" aria-label="Next month" onClick={() => shift(1)}>
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
      <div className="cal-grid">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((v) => (
          <small key={v}>{v}</small>
        ))}
        {days.map((k) => {
          const { n, done, rate, full } = historySummary(s, k),
            inMonth = k >= month && k < next
          const planned = agenda.rows.get(k)
          const starts = plans.filter((a) => a.start === k).map((a) => a.plan.title + ' starts')
          const first = !!starts.length || s.runs.some((a) => a.startDate === k && !a.archived)
          return (
            <button
              key={k}
              className={
                calendarCss.cell +
                ' ' +
                (!inMonth ? 'muted ' : '') +
                (full ? 'full ' : '') +
                (k === now ? 'current' : '')
              }
              onClick={() => pick(k)}
              title={[...starts, planned && taskCount(planned)].filter(Boolean).join(' · ') || undefined}
              aria-label={[
                fullDate(k),
                n ? done + ' of ' + n + ' habits' : '',
                ...starts,
                planned && taskCount(planned),
              ]
                .filter(Boolean)
                .join(', ')}
            >
              <div className="line">
                <b>{Number(k.slice(-2))}</b>
                {first ? <Flag size={15} color="var(--acid)" /> : s.journal[k] ? <PenLine size={14} /> : null}
              </div>
              {planned && <span className={calendarCss.mark} aria-hidden />}
              {n > 0 && k <= now ? (
                <div>
                  <small>
                    {done}/{n}
                  </small>
                  <Bar rate={rate} />
                </div>
              ) : (
                <small>{first ? 'Start' : n ? n + ' due' : ''}</small>
              )}
            </button>
          )
        })}
      </div>
      <div className="flex small">
        <Flag size={15} color="var(--acid)" /> Challenge start <PenLine size={15} /> Reflection{' '}
        {agenda.total > 0 && (
          <>
            <span className={calendarCss.mark} aria-hidden /> Tasks
          </>
        )}
        <span>Choose any day to open its checklist.</span>
      </div>
      {!!plans.length && (
        <p className="hint">
          Daily totals cover 75 programs and recurring habits. Other challenge scores appear in Insights.
        </p>
      )}
      {hasPartialHistory(s, month, addDays(next, -1)) && <PartialHistory />}
      <Agenda agenda={agenda} key={month} />
    </section>
  )
}
function Goals() {
  const { s, now, open, update } = useUI()
  const active = s.habits.filter((h) => !h.archived),
    targets = active.filter((h) => h.kind === 'total'),
    habits = active.filter((h) => h.kind !== 'total')
  const archived = s.habits.filter((h) => h.archived)
  return (
    <div className="two">
      <div className="stack">
        <section className="panel stack">
          <h2>Personal goals</h2>
          {targets.length ? (
            <div>
              {targets.map((h) => (
                <GoalLine h={h} key={h.id} />
              ))}
            </div>
          ) : (
            <Suggestions />
          )}
          <button className="secondary" onClick={() => open({ type: 'habit', kind: 'total' })}>
            <Plus size={18} />
            New goal
          </button>
        </section>
        <VisionCard />
        <section className="panel stack">
          <div className="line">
            <h2>Recurring habits</h2>
            <button className="link" onClick={() => open({ type: 'habit' })}>
              <Plus size={17} />
              Add habit
            </button>
          </div>
          {habits.map((h) => (
            <button className="row-link" key={h.id} onClick={() => open({ type: 'habit', habit: h })}>
              <Art icon={h.icon} />
              <div>
                <b>{h.title}</b>
                <small>
                  {scheduleText(h)}
                  {h.kind === 'count' ? ' · ' + fmt(h.target) + ' ' + h.unit : ''}
                </small>
                <small>
                  {h.start > now
                    ? 'Starts ' + fullDate(h.start)
                    : h.end && h.end < now
                      ? 'Ended ' + fullDate(h.end)
                      : streak(s, now, h) + ' in a row'}
                </small>
              </div>
              <ChevronRight size={18} />
            </button>
          ))}
          {!habits.length && (
            <>
              <p>
                Build a routine around your challenge. Add a simple check-in or set a number to reach on
                selected days.
              </p>
              <div className="suggestions">
                {[
                  { title: 'Meditate', icon: 'mind', target: 10, unit: 'min' },
                  { title: 'Deep work', icon: 'work', target: 60, unit: 'min' },
                ].map((x) => (
                  <button
                    key={x.title}
                    onClick={() => open({ type: 'habit', kind: 'count', suggest: x as Partial<Habit> })}
                  >
                    <Plus size={15} />
                    {x.title} · {x.target} min
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
      <div className="stack">
        <section className="panel stack">
          <h2>Challenges</h2>
          <PlanPanel mode="goals" />
          {s.runs
            .filter((r) => !r.archived)
            .map((r) => {
              const stat = runStats(r, now)
              return (
                <button className="hero panel" key={r.id} onClick={() => open({ type: 'challenge', run: r })}>
                  <span className="tag">
                    <Flag size={14} />
                    {stat.practice
                      ? 'Practice'
                      : stat.win
                        ? 'Complete'
                        : stat.ended
                          ? 'Finished'
                          : 'Day ' + stat.day}
                  </span>
                  <span className="hero-title">{definition(r).name}</span>
                  <span className="hero-meta">
                    {fullDate(r.startDate)} – {fullDate(addDays(r.startDate, 74))}
                  </span>
                  <span className="hero-action">
                    Manage challenge <ChevronRight size={16} />
                  </span>
                </button>
              )
            })}
          {s.runs.filter((r) => !r.archived).length < 2 && (
            <button className="secondary" onClick={() => open({ type: 'challenge' })}>
              <Plus size={18} />
              Add a 75-day program
            </button>
          )}
        </section>
        <section className="panel stack">
          <h2>Archive</h2>
          {!archived.length && !s.runs.some((r) => r.archived) && (
            <p>Previous attempts and retired habits will appear here.</p>
          )}
          {s.runs
            .filter((r) => r.archived)
            .map((r) => (
              <button className="row-link" key={r.id} onClick={() => open({ type: 'challenge', run: r })}>
                <Flag color="var(--acid)" size={20} />
                <div>
                  <b>{definition(r).name}</b>
                  <small>
                    {fullDate(r.startDate)} · {runStats(r, r.end || now).done}/75 complete
                  </small>
                </div>
                <ChevronRight size={18} />
              </button>
            ))}
          {archived.map((h) => (
            <div className="row-link" key={h.id}>
              <Art icon={h.icon} />
              <div>{h.title}</div>
              <button
                className="link"
                onClick={() =>
                  update((s) => ({
                    ...s,
                    habits: s.habits.map((a) => (a.id === h.id ? { ...a, archived: false } : a)),
                  }))
                }
              >
                <RotateCcw size={15} />
                Restore
              </button>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
function Insights() {
  const { s, now, pick } = useUI()
  const [mode, set] = useState<'7 days' | '30 days' | '90 days' | '2027'>('30 days')
  const year = mode === '2027',
    length = year ? 365 : parseInt(mode),
    start = year ? '2027-01-01' : addDays(now, 1 - length)
  const end = addDays(start, length - 1)
  const report = useMemo(() => planInsights(s.challenges, start, end, now), [s.challenges, start, end, now])
  const series = range(length).map((i) => {
    const date = addDays(start, i)
    return { date, ...historySummary(s, date) }
  })
  const due = series.filter((a) => a.n && a.date <= now)
  const n = due.reduce((v, x) => v + x.n, 0),
    done = due.reduce((v, x) => v + x.done, 0)
  let best = 0,
    seq = 0
  const breakdown: Record<string, { n: number; done: number; title: string; icon: Habit['icon'] }> = {}
  for (const row of due) {
    seq = row.full ? seq + 1 : 0
    best = Math.max(seq, best)
    for (const x of historyItems(s, row.date)) {
      const key = x.run ? x.run.defId + '-' + x.task : 'custom-' + x.key
      const entry = (breakdown[key] ??= {
        n: 0,
        done: 0,
        title: x.title + (x.run?.defId === 'soft75' ? ' · Soft' : ''),
        icon: x.icon,
      })
      entry.n++
      entry.done += Number(x.done)
    }
  }
  const rates = Object.values(breakdown).sort((a, b) => a.done / a.n - b.done / b.n)
  return (
    <div className="stack">
      <YearView />
      <Recap />
      <Rewards />
      <div className="insight-header line">
        <h2>
          {label(start)} – {fullDate(series.at(-1)!.date)}
        </h2>
        <Tabs choices={['7 days', '30 days', '90 days', '2027'] as const} chosen={mode} onChange={set} />
      </div>
      {report && (
        <>
          <section className="panel stack">
            <div className="line">
              <h2>Challenge plans</h2>
              {report.required > 0 && <h2 className="accent">{pct(report.earned, report.required)}%</h2>}
            </div>
            <p>{scoreCaption(report)}</p>
            {report.rows.map((row) => (
              <div key={row.id} className="metric">
                <Flag size={19} color="var(--acid)" />
                <div>
                  <div className="line">
                    <b>{row.title}</b>
                    {row.required > 0 && (
                      <small>
                        {row.earned} / {row.required}
                      </small>
                    )}
                  </div>
                  {row.required > 0 && <Bar rate={pct(row.earned, row.required)} />}
                  <p className="small" style={{ whiteSpace: 'pre-line', marginTop: 5 }}>
                    {planDetail(row, now)}
                  </p>
                </div>
              </div>
            ))}
          </section>
          <h2>75 programs & recurring habits</h2>
        </>
      )}
      <div className="stats-grid">
        {[
          ['Completion', n ? pct(done, n) + '%' : '—'],
          ['Habits done', fmt(done)],
          ['Perfect days', due.filter((x) => x.full).length],
          ['Best streak', best],
        ].map(([title, val]) => (
          <section className="panel" key={title}>
            <small>{title}</small>
            <strong>{val}</strong>
          </section>
        ))}
      </div>
      <section className="panel stack">
        <div className="line">
          <h2>Daily consistency</h2>
          <small>
            {done} / {n} habits
          </small>
        </div>
        {length <= 30 ? (
          <div className="chart">
            {series.map((x) => (
              <button
                key={x.date}
                title={fullDate(x.date) + ' · ' + x.rate + '%'}
                aria-label={fullDate(x.date) + ' ' + x.rate + '%'}
                onClick={() => pick(x.date)}
              >
                <span>
                  <i style={{ height: x.rate + '%', minHeight: x.rate ? 2 : 0 }} />
                </span>
                {length === 7 && <small>{label(x.date, { weekday: 'short' })}</small>}
              </button>
            ))}
          </div>
        ) : (
          <div className="heat">
            {series.map((x) => (
              <button
                key={x.date}
                className={x.date > now ? 'ahead' : ''}
                title={fullDate(x.date) + ' · ' + x.rate + '%'}
                aria-label={fullDate(x.date) + ' ' + x.rate + '%'}
                style={{
                  background: x.rate ? 'color-mix(in srgb,var(--acid) ' + x.rate + '%,#262a25)' : undefined,
                }}
                onClick={() => pick(x.date)}
              />
            ))}
          </div>
        )}
        <div className="line small">
          <span>{label(start)}</span>
          <span>{label(series.at(-1)!.date)}</span>
        </div>
        {!n ? (
          <p>
            {year && now < start
              ? '2027 starts on January 1. Practice days stay in December.'
              : 'No habits scheduled in this period.'}
          </p>
        ) : (
          <p>
            {length <= 30
              ? 'Bar height shows the share of habits completed.'
              : 'Brighter green shows more habits completed.'}{' '}
            Choose a day to see the log.
          </p>
        )}
        {hasPartialHistory(s, start, series.at(-1)!.date) && <PartialHistory />}
      </section>
      <section className="panel stack">
        <h2>By habit</h2>
        {!rates.length && <p>No check-ins due for this period.</p>}
        {rates.map((x, i) => (
          <div className="metric" key={i}>
            <Art icon={x.icon} />
            <div>
              <div className="line">
                <b>{x.title}</b>
                <small>
                  {x.done} / {x.n}
                </small>
              </div>
              <Bar rate={pct(x.done, x.n)} />
            </div>
            <b>{pct(x.done, x.n)}%</b>
          </div>
        ))}
      </section>
    </div>
  )
}
function Journal() {
  const { s, photos, open, pick, now } = useUI()
  const [search, set] = useState('')
  const entries = Object.keys(s.journal)
    .sort()
    .reverse()
    .filter((d) =>
      [
        s.journal[d].note,
        fullDate(d),
        d,
        s.journal[d].rating ? s.journal[d].rating + '/10' : '',
        feels[s.journal[d].mood - 1],
      ]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    )
  const keys = Object.keys(photos)
    .filter((k) => s.runs.some((r) => k.startsWith(r.id + ':')))
    .sort((a, b) => b.slice(-10).localeCompare(a.slice(-10)))
  return (
    <div className="two">
      <section className="panel stack">
        <NotesCard />
        <h2>Reflections</h2>
        {!!Object.keys(s.journal).length && (
          <input
            type="search"
            aria-label="Search reflections"
            placeholder="Note, date, mood or rating"
            value={search}
            onChange={(e) => set(e.target.value)}
          />
        )}
        {!entries.length && (
          <div className="empty">
            <NotebookPen size={30} color="var(--acid)" />
            <p>{search ? 'No matching reflections.' : 'Record a win, a setback, or a plan for tomorrow.'}</p>
          </div>
        )}
        {entries.map((k) => {
          const j = s.journal[k],
            Mood = moods[j.mood - 1]
          return (
            <div key={k} className="inset stack">
              <div className="line">
                <button onClick={() => pick(k)}>
                  {Mood && <Mood size={21} color="var(--acid)" />}
                  {fullDate(k)}
                  {j.rating ? ' · ' + j.rating + '/10' : ''}
                </button>
                <button className="link" onClick={() => open({ type: 'journal', date: k })}>
                  Edit
                </button>
              </div>
              <p style={{ whiteSpace: 'pre-wrap' }}>{j.note || feels[j.mood - 1]}</p>
            </div>
          )
        })}
      </section>
      <section className="panel stack">
        <h2>Progress photos</h2>
        <p>
          Photos stay in this browser. Include them in a backup before switching devices or clearing browser
          data.
        </p>
        {keys.length ? (
          <div className="gallery">
            {keys.map((k) => (
              <button key={k} onClick={() => open({ type: 'photo', photoId: k })}>
                <img loading="lazy" alt={'Progress on ' + fullDate(k.slice(-10))} src={photos[k]} />
                <small>{label(k.slice(-10))}</small>
              </button>
            ))}
          </div>
        ) : (
          <div className="empty">
            <ImagePlus size={30} />
            <span>Use the camera in your checklist to add a photo.</span>
            <button className="link" onClick={() => pick(now)}>
              Open today
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
export function Views({ tab }: { tab: Tab }) {
  if (tab === 'Calendar') return <CalendarView />
  if (tab === 'Goals') return <Goals />
  if (tab === 'Insights') return <Insights />
  return <Journal />
}
