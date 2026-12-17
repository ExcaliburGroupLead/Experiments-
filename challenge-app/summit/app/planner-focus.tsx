'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Pause, Play, Timer } from 'lucide-react'
import { fullDate, uid } from '../lib/model'
import {
  cancelFocus,
  eligibleMinuteHabit,
  finishFocus,
  focusLeft,
  pauseFocus,
  resumeFocus,
  startFocus,
  type DayTask,
  type FocusTimer,
  type Planner,
} from '../lib/core/planner'
import { useUI } from './ui'
import type { WritePlan } from './planner'
import styles from './planner.module.css'

function useRemaining(timer: FocusTimer) {
  const [elapsed, refresh] = useState(() => Date.now())
  useEffect(() => {
    const tick = () => refresh(Date.now())
    tick()
    if (timer.runningSince === undefined) return
    const interval = window.setInterval(() => {
      const stamp = Date.now()
      refresh(stamp)
      if (focusLeft(timer, stamp) <= 0) window.clearInterval(interval)
    }, 500)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [timer])
  return Math.max(0, Math.ceil(focusLeft(timer, elapsed) / 1000))
}

const digits = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
export function Clock({ timer }: { timer: FocusTimer }) {
  const left = useRemaining(timer)
  return <span role="timer">{left ? digits(left) : 'Log time'}</span>
}

export function FocusSetup({ task, write, back }: { task: DayTask; write: WritePlan; back: () => void }) {
  const { now } = useUI()
  const [value, set] = useState('25')
  const minutes = Number(value)
  return (
    <form
      className={styles.stack}
      onSubmit={(e) => {
        e.preventDefault()
        if (
          write((p) => startFocus(p, { id: uid(), day: task.day, taskId: task.id, minutes }, Date.now(), now))
        )
          back()
      }}
    >
      <button type="button" className={styles.back} onClick={back}>
        <ArrowLeft size={16} />
        Back to plan
      </button>
      <div className={styles.focus}>
        <span className={styles.eyebrow}>
          <Timer size={16} />
          Focus session
        </span>
        <h3>{task.title}</h3>
        <div className={styles.face}>
          {minutes >= 15 && minutes <= 90 && Number.isInteger(minutes) ? digits(minutes * 60) : '—'}
        </div>
        <div className={styles.presets}>
          {[15, 25, 45, 60, 90].map((n) => (
            <button
              key={n}
              type="button"
              aria-label={n + ' minutes'}
              aria-pressed={minutes === n}
              onClick={() => set(String(n))}
            >
              {n}
            </button>
          ))}
        </div>
        <label>
          Minutes
          <input
            type="number"
            inputMode="numeric"
            min="15"
            max="90"
            step="1"
            required
            value={value}
            onChange={(e) => set(e.target.value)}
          />
        </label>
      </div>
      <p>
        Close the planner while you work. When time runs out, return here to log the session and choose
        whether to credit a habit.
      </p>
      <button className="primary">
        <Play size={17} />
        Start focus
      </button>
    </form>
  )
}

export function ActiveFocus({ timer, write }: { timer: FocusTimer; write: WritePlan }) {
  const { s, now } = useUI()
  const [target, link] = useState(timer.habitId ?? '')
  const [confirm, ask] = useState(false)
  const left = useRemaining(timer)
  const paused = timer.runningSince === undefined
  const choices = s.habits.filter((h) => eligibleMinuteHabit(h, timer.day, s.planner))
  const selected = choices.find((h) => h.id === target)
  const toggle = (p: Planner) => {
    if (p.timer?.id !== timer.id || p.timer.runningSince !== timer.runningSince)
      throw Error('The timer changed. Check its current status.')
    return paused ? resumeFocus(p, Date.now()) : pauseFocus(p, Date.now())
  }
  return (
    <div className={styles.focus}>
      <span role="status" className={styles.eyebrow}>
        <Timer size={15} />
        {!left ? 'Ready to log' : paused ? 'Focus paused' : 'Focusing'}
      </span>
      <h3>{s.planner?.tasks.find((t) => t.id === timer.taskId)?.title}</h3>
      <div className={styles.face} role="timer">
        {digits(left)}
      </div>
      <div className="bar">
        <div style={{ width: 100 - (100 * left) / (timer.minutes * 60) + '%' }} />
      </div>
      <small>
        {timer.minutes} min · {fullDate(timer.day)}
      </small>
      {confirm ? (
        <>
          <p>Discard this session? No minutes will be logged.</p>
          <button type="button" className="danger" onClick={() => write((p) => cancelFocus(p, timer.id))}>
            Discard session
          </button>
          <button type="button" className="secondary" onClick={() => ask(false)}>
            Keep session
          </button>
        </>
      ) : (
        <>
          {left > 0 ? (
            <button type="button" className="primary" onClick={() => write(toggle)}>
              {paused ? <Play size={17} /> : <Pause size={17} />}
              {paused ? 'Resume' : 'Pause'}
            </button>
          ) : (
            <>
              {choices.length > 0 && (
                <label>
                  Also add minutes to
                  <select value={selected?.id ?? ''} onChange={(e) => link(e.target.value)}>
                    <option value="">Task only</option>
                    {choices.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.title}
                      </option>
                    ))}
                  </select>
                  {selected && (
                    <span>
                      {selected.logs[timer.day] || 0} → {(selected.logs[timer.day] || 0) + timer.minutes} min
                    </span>
                  )}
                </label>
              )}
              <button
                type="button"
                className="primary"
                onClick={() => write((p) => finishFocus(p, timer.id, Date.now(), now, selected?.id ?? null))}
              >
                <Check size={17} />
                Log {timer.minutes} minutes
              </button>
              <small>Mark the task complete separately when it’s done.</small>
            </>
          )}
          <button type="button" className={styles.remove} onClick={() => ask(true)}>
            Discard
          </button>
        </>
      )}
    </div>
  )
}
