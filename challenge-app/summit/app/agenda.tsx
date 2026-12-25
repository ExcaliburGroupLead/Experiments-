'use client'
import { useState } from 'react'
import { ChevronDown, ChevronRight, ChevronUp } from 'lucide-react'
import { fullDate, label } from '../lib/model'
import { taskCount, type AgendaMonth } from '../lib/core/agenda'
import { useUI } from './ui'
import css from './agenda.module.css'

export function Agenda({ agenda }: { agenda: AgendaMonth }) {
  const { open } = useUI()
  const [expanded, expand] = useState(false)
  if (!agenda.total) return null
  const Chevron = expanded ? ChevronUp : ChevronDown
  return (
    <section className={css.agenda}>
      <div className="line">
        <h2>Task agenda</h2>
        <strong className="accent">
          {agenda.done} / {agenda.total} done
        </strong>
      </div>
      {(expanded ? agenda.dates : agenda.preview).map((row) => (
        <button
          key={row.day}
          className={css.entry}
          aria-label={['Open daily plan', fullDate(row.day), row.title, row.detail, taskCount(row)].join(
            ', ',
          )}
          onClick={() => open({ type: 'planner', day: row.day })}
        >
          <span className={css.date}>
            <small>{label(row.day, { weekday: 'short' })}</small>
            <b>{Number(row.day.slice(-2))}</b>
          </span>
          <span className={css.text}>
            <strong>{row.title}</strong>
            <small>{row.detail}</small>
          </span>
          <b className={row.done === row.total ? 'accent' : ''}>
            {row.done}/{row.total}
          </b>
          <ChevronRight size={16} color="var(--mid)" />
        </button>
      ))}
      {agenda.dates.length > agenda.preview.length && (
        <button className={css.more} aria-expanded={expanded} onClick={() => expand(!expanded)}>
          {expanded ? 'Show fewer dates' : 'Show all ' + agenda.dates.length + ' dates'}
          <Chevron size={16} />
        </button>
      )}
    </section>
  )
}
