'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Grid3x3 } from 'lucide-react'
import { useUI } from './ui'
import { addDays } from '../lib/dates'
import { label, range } from '../lib/model'
import { marks, visitLabel, weekCaption, yearGrid, yearTracks } from '../lib/core/year'
import css from './year-view.module.css'

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export function YearView() {
  const [open, toggle] = useState(false)
  const Arrow = open ? ChevronUp : ChevronDown
  return (
    <section className={'panel ' + css.box}>
      <button className={css.head} aria-expanded={open} onClick={() => toggle(!open)}>
        <Grid3x3 size={22} color="var(--acid)" />
        <span>
          <b>Habit history</b>
          <small>365-day grid and weekly check-ins</small>
        </span>
        <Arrow size={20} color="var(--mid)" />
      </button>
      {open && <History />}
    </section>
  )
}

function History() {
  const { s, now, pick } = useUI()
  const [chosen, choose] = useState('')
  const [inspect, setWeek] = useState('')
  const [more, expand] = useState(false)
  const rail = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(false)
  const tracks = useMemo(() => yearTracks(s, now), [s, now])
  const track = tracks.find((t) => t.id === chosen) ?? tracks[0]
  const grid = useMemo(() => (track ? yearGrid(track, now) : null), [track, now])
  const focus = grid?.weeks.findIndex((w) => w.monday === inspect) ?? -1
  const index = focus < 0 ? 52 : focus
  useEffect(() => {
    const el = rail.current
    if (el) el.scrollLeft = (el.scrollWidth * (index + 0.5)) / 53 - el.clientWidth / 2
  }, [index, zoom])
  if (!grid || !track)
    return <p className={css.detail}>Add a habit or start a challenge in Goals to see your year.</p>
  const monday = grid.weeks[index].monday
  const selected = [track, ...tracks.filter((t) => t !== track)]
  const rows = more ? selected : selected.slice(0, 4)
  return (
    <div className={css.detail}>
      <div className={css.summary}>
        <select aria-label="Choose a habit" value={track.id} onChange={(e) => choose(e.target.value)}>
          {tracks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title} · {t.group}
            </option>
          ))}
        </select>
        <div className={css.numbers}>
          <strong>{grid.done}</strong>
          <span>
            <b>Days met</b>
            <small>
              {label(grid.start, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}{' '}
              – today
            </small>
          </span>
        </div>
        <button className={css.zoom} type="button" onClick={() => setZoom(!zoom)}>
          {zoom ? 'Full year' : 'Zoom in'}
        </button>
        <p>{grid.trend}</p>
      </div>
      <div className={css.chart} data-fit={!zoom}>
        <div className={css.axis}>
          {days.map((d, i) => (
            <span key={d}>{i % 2 === 0 ? d : ''}</span>
          ))}
        </div>
        <div className={css.rail} ref={rail}>
          {grid.weeks.map((w, i) => (
            <button
              key={w.monday}
              className={css.week}
              aria-pressed={index === i}
              aria-label={'Inspect ' + weekCaption(w.monday)}
              onClick={() => setWeek(w.monday)}
            >
              {w.month && (
                <span className={css.month}>
                  <span>{w.month.slice(0, 1)}</span>
                  <span>{w.month.slice(1)}</span>
                </span>
              )}
              {w.days.map((m, j) => (
                <span
                  key={j}
                  title={m ? label(addDays(w.monday, j)) + ' · ' + marks[m].label : ''}
                  style={{
                    backgroundColor: m ? marks[m].color : 'transparent',
                  }}
                />
              ))}
            </button>
          ))}
        </div>
      </div>
      <div className={css.key}>
        {grid.legend.map((m) => (
          <span key={m}>
            <i style={{ backgroundColor: marks[m].color }} />
            {marks[m].label}
          </span>
        ))}
      </div>
      <div className={css.controls}>
        <button
          aria-label="Previous week"
          disabled={index === 0}
          onClick={() => setWeek(grid.weeks[index - 1].monday)}
        >
          <ChevronLeft size={18} />
        </button>
        <b>{weekCaption(monday)}</b>
        <button
          aria-label="Next week"
          disabled={index === 52}
          onClick={() => setWeek(grid.weeks[index + 1].monday)}
        >
          <ChevronRight size={18} />
        </button>
        {index !== 52 && (
          <button className={css.current} onClick={() => setWeek('')}>
            This week
          </button>
        )}
      </div>
      <small>Select a week in the grid, then choose a day to open its log.</small>
      <div className={css.matrix}>
        {rows.map((row, i) => (
          <div key={row.id} className={css.row}>
            <button aria-pressed={!i} className={css.title} onClick={() => choose(row.id)}>
              <small>{row.group}</small>
              <b>{row.title}</b>
            </button>
            {range(7).map((j) => {
              const day = addDays(monday, j)
              const v = row.at(day)
              const hue = ['off', 'unknown', 'future', 'flex'].includes(v.mark)
                ? '#a4a7af'
                : marks[v.mark].color
              const disabled = day < grid.start
              const title = visitLabel(row, v)
              return (
                <button
                  key={j}
                  disabled={disabled}
                  className={css.day}
                  style={{ color: hue, backgroundColor: hue + '14' }}
                  aria-label={title}
                  title={title}
                  aria-current={day === now ? 'date' : undefined}
                  onClick={() => pick(day)}
                >
                  <small>{days[j]}</small>
                  <span>{Number(day.slice(-2))}</span>
                  <b>{disabled ? '' : marks[v.mark].symbol}</b>
                </button>
              )
            })}
          </div>
        ))}
      </div>
      {tracks.length > 4 && (
        <button className={css.more} onClick={() => expand(!more)}>
          {more ? 'Show fewer' : 'See all ' + tracks.length + ' habits and tasks'}
        </button>
      )}
    </div>
  )
}
