'use client'
import { useState } from 'react'
import { ChevronRight, NotebookPen } from 'lucide-react'
import { Sheet, useUI } from './ui'
import { type Habit, fullDate, label } from '../lib/model'
import { pageName, type Page } from '../lib/core/notebook'
import { useNotebook } from '../lib/core/useNotebook'
import { resting, useRest, restLabel } from '../lib/core/useRest'
import { milestones } from '../lib/core/planning'
import { recapLines } from '../lib/core/recap'
import css from './extras.module.css'

export function NotesCard() {
  const { pilot, open, s } = useUI()
  if (!pilot) return null
  const n = s.pages?.length ?? 0
  return (
    <button className={'inset ' + css.item} onClick={() => open({ type: 'notebook' })}>
      <NotebookPen size={22} color="var(--acid)" />
      <span>
        <strong>Notebook</strong>
        <small>
          {n
            ? n + ' page' + (n === 1 ? '' : 's') + ' · ' + pageName(s.pages![0])
            : 'Keep ideas and plans together.'}
        </small>
      </span>
      <ChevronRight size={20} color="var(--mid)" />
    </button>
  )
}
export function Notebook() {
  const { s, update, now, status } = useUI()
  const n = useNotebook(s, update, now),
    p = n.draft
  const row = (v: Page) => (
    <button
      key={v.id}
      className={'inset ' + css.item}
      style={{ marginLeft: v.parent && !p ? 18 : 0 }}
      onClick={() => n.select(v)}
    >
      <span>
        <strong>{pageName(v)}</strong>
        <small>
          {v.parent ? 'Subpage · ' : ''}
          {fullDate(v.updated)}
        </small>
      </span>
      <ChevronRight color="var(--mid)" size={18} />
    </button>
  )
  if (!p)
    return (
      <Sheet title="Notebook" key="list">
        <button className="primary" onClick={() => n.start()}>
          New page
        </button>
        {s.version === 3 && (
          <small>Typing on a new page upgrades this test record and keeps a copy in Settings.</small>
        )}
        {s.pages?.length ? (
          <label>
            Search pages
            <input
              type="search"
              value={n.q}
              onChange={(e) => n.search(e.target.value)}
              placeholder="Title or page text"
            />
          </label>
        ) : null}
        {n.results.map(row)}
        {!n.results.length && (
          <p>{n.q ? 'No matching pages.' : 'Start a page for a project. Add subpages for the details.'}</p>
        )}
      </Sheet>
    )
  return (
    <Sheet title="Notebook" key={p.id}>
      <button className="link" disabled={!!n.error} onClick={() => n.select(n.parent)}>
        {n.parent ? 'Back to ' + pageName(n.parent) : 'All pages'}
      </button>
      <label>
        Page title
        <input
          data-focus
          value={p.title}
          placeholder="Untitled page"
          maxLength={100}
          onChange={(e) => n.edit({ title: e.target.value })}
        />
      </label>
      <label>
        Page text
        <textarea
          aria-label="Page text"
          rows={8}
          maxLength={12000}
          value={p.body}
          placeholder="Write here…"
          onChange={(e) => n.edit({ body: e.target.value })}
        />
      </label>
      {n.error ? (
        <>
          <p role="alert" className="problem">
            {n.error}
          </p>
          <button className="secondary" onClick={() => n.edit({})}>
            Retry save
          </button>
        </>
      ) : (
        <small role="status">
          {p.revision
            ? status === 'saved'
              ? 'Saved'
              : status === 'saving'
                ? 'Saving…'
                : 'Check sync before closing this tab.'
            : 'Saves as you type'}
        </small>
      )}
      {p.revision > 0 && !p.parent && !n.error && (
        <>
          <button className="secondary" onClick={() => n.start(p.id)}>
            Add subpage
          </button>
          {n.children.map(row)}
        </>
      )}
      {p.revision > 0 &&
        !n.error &&
        (n.children.length ? (
          <small>Delete subpages first to remove this page.</small>
        ) : (
          <button
            className="danger"
            onClick={() => {
              if (window.confirm('Delete “' + pageName(p) + '”?')) n.remove()
            }}
          >
            Delete page
          </button>
        ))}
    </Sheet>
  )
}
export function Milestones({ h }: { h: Habit }) {
  const { pilot, s, now, open } = useUI()
  if (!pilot || h.archived) return null
  const { done, count, next } = milestones(s, h.id)
  return (
    <div className="inset stack">
      <div className="line">
        <strong>Milestones</strong>
        <strong className="accent">
          {done} / {count}
        </strong>
      </div>
      <p>
        {next
          ? label(next.day) + ' · ' + next.title
          : count
            ? 'All milestones complete.'
            : 'Plan steps toward this goal. Goal totals are tracked separately.'}
      </p>
      <button
        type="button"
        className="secondary"
        onClick={() => open({ type: 'planner', goalId: h.id, day: now < h.start ? h.start : now })}
      >
        Add milestone
      </button>
    </div>
  )
}
export function RestLink({ h }: { h: Habit }) {
  const { pilot } = useUI()
  const [expanded, toggle] = useState(false)
  if (!pilot || h.archived || h.kind === 'total') return null
  return (
    <>
      <button type="button" className="secondary" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
        {expanded ? 'Hide rest days' : 'Plan a rest day'}
      </button>
      {expanded && (
        <div className="inset stack">
          <RestFields id={h.id} />
        </div>
      )}
    </>
  )
}
export function RestStrip() {
  const { pilot, s, d, open } = useUI()
  if (!pilot) return null
  return (
    <>
      {resting(s, d).map((h) => (
        <button key={h.id} className="secondary" onClick={() => open({ type: 'break', id: h.id })}>
          {restLabel(h)}
        </button>
      ))}
    </>
  )
}
export function RestSettings({ id }: { id: string }) {
  return (
    <Sheet title="Planned rest">
      <RestFields id={id} />
    </Sheet>
  )
}
function RestFields({ id }: { id: string }) {
  const { s, d: day, now, update, toast } = useUI()
  const r = useRest(s, id, day, now, update)
  if (!r.h) return null
  return (
    <>
      <strong>{r.h.title}</strong>
      <p>
        A rest day preserves your streak for this habit. It saves immediately and leaves 75 Hard unchanged.
      </p>
      {(!r.h.end || r.h.end >= r.min) && (
        <>
          <label>
            Rest date
            <input
              type="date"
              value={r.date}
              min={r.min}
              max={r.h.end || '2199-12-31'}
              onChange={(e) => r.choose(e.target.value)}
            />
          </label>
          {r.reason ? <small>{r.reason}</small> : null}
          <button
            type="button"
            className="primary"
            disabled={!!r.reason}
            onClick={() => {
              if (r.change(r.date, true)) toast('Rest day planned')
            }}
          >
            Schedule rest
          </button>
        </>
      )}
      {!!r.error && (
        <p className="problem" role="alert">
          {r.error}
        </p>
      )}
      {r.planned.map((d) => (
        <button
          type="button"
          key={d}
          className="link"
          onClick={() => {
            if (r.change(d, false)) toast('Rest day removed')
          }}
        >
          Remove rest · {fullDate(d)}
        </button>
      ))}
    </>
  )
}
export function Recap() {
  const { s, now, pilot } = useUI()
  if (!pilot) return null
  const r = recapLines(s, now)
  return (
    <section className="panel stack">
      <div className="line">
        <h2>Last 7 days</h2>
        <small>
          {label(r.start)} – {label(now)}
        </small>
      </div>
      <div className={css.stats}>
        {['Tasks', 'Focus', 'Rating'].map((name, i) => (
          <div key={name}>
            <small>{name}</small>
            <strong>{r.stats[i]}</strong>
            <small>{r.prior[i]}</small>
          </div>
        ))}
      </div>
      <small>Lower row · previous 7 days</small>
      <p className={css.rule}>{r.pattern}</p>
    </section>
  )
}
