'use client'
import { useMemo, useState } from 'react'
import {
  Award,
  ChevronDown,
  Check,
  Circle,
  Flag,
  Target,
  Timer,
  BookOpen,
  Flame,
  CalendarCheck,
  Mountain,
  Trophy,
} from 'lucide-react'
import { rewards, scoringNote } from '../lib/core/rewards'
import { fmt } from '../lib/model'
import { useUI } from './ui'
import css from './rewards.module.css'

const badges = [Flag, Target, Timer, BookOpen, Flame, CalendarCheck, Mountain, Trophy]
function Meter({ fraction, muted }: { fraction: number; muted?: boolean }) {
  return (
    <span className={css.meter} aria-hidden="true">
      <span style={{ width: fraction + '%', backgroundColor: muted ? 'var(--mid)' : 'var(--acid)' }} />
    </span>
  )
}

export function Rewards() {
  const { s, now } = useUI()
  const [open, toggle] = useState(false)
  const r = useMemo(() => rewards(s, now), [s, now])
  const { monthly: m } = r
  const max = Math.max(m.current, m.best ?? 0, 1)
  return (
    <section className={'panel ' + css.wrap}>
      <button className={css.summary} aria-expanded={open} onClick={() => toggle(!open)}>
        <span className={css.rank}>
          <span className={css.medal}>
            <Award size={24} />
          </span>
          <span>
            <span className={css.eyebrow}>
              Level {r.level} · {fmt(r.xp)} XP
            </span>
            <span className={css.display}>{r.tier}</span>
          </span>
        </span>
        <span className={css.advance}>
          <Meter fraction={r.progress} />
          <span className={css.pair}>
            <small>{r.remaining} XP to level up</small>
            <b>
              {r.unlocked} / {r.badges.length} badges
            </b>
          </span>
        </span>
        <ChevronDown size={19} className={css.arrow} />
      </button>
      {open && (
        <div className={css.details}>
          <section className={css.section}>
            <div className={css.pair}>
              <h3>Today</h3>
              <em>
                {r.today} / {r.dailyCap} XP
              </em>
            </div>
            {r.breakdown.map((row) => {
              const Icon = row.earned ? Check : Circle
              return (
                <div key={row.title} className={css.criterion} data-earned={row.earned}>
                  <Icon size={17} aria-label={row.earned ? 'Earned' : 'Open'} role="img" />
                  <span>{row.title}</span>
                  <strong>+{row.amount} XP</strong>
                </div>
              )
            })}
            <small>{scoringNote}</small>
          </section>
          <section className={css.section}>
            <h3>Personal record</h3>
            <div className={css.pair}>
              <span>{m.label}</span>
              <b>{fmt(m.current)} XP</b>
            </div>
            <Meter fraction={(m.current * 100) / max} />
            {m.best !== undefined && (
              <>
                <div className={css.pair}>
                  <span>{m.bestLabel}</span>
                  <b>{fmt(m.best)} XP</b>
                </div>
                <Meter fraction={(m.best * 100) / max} muted />
              </>
            )}
            <small>{m.recordText}</small>
          </section>
          <section className={css.shelf}>
            <div className={css.pair}>
              <h3>Badges</h3>
              <em>{r.next ? 'Up next · ' + r.next.title : 'All badges earned'}</em>
            </div>
            <ul className={css.badges}>
              {r.badges.map((b, i) => {
                const Icon = badges[i]
                return (
                  <li className={css.criterion} data-earned={b.earned} key={b.title}>
                    <span className={css.icon}>
                      <Icon size={18} />
                    </span>
                    <span>
                      <b>{b.title}</b>
                      <small>{b.rule}</small>
                    </span>
                    {b.earned ? (
                      <Check size={19} aria-label="Earned" role="img" />
                    ) : (
                      <strong>
                        {b.progress} / {b.target}
                      </strong>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        </div>
      )}
    </section>
  )
}
