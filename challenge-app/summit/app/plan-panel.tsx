'use client'
import { useState, type FormEvent } from 'react'
import { Archive, ArrowRight, Check, ChevronDown, Copy, Link2, Plus, Unlink } from 'lucide-react'
import { fmt, fullDate, label } from '../lib/model'
import { logEntry, markMiss, panels, retire } from '../lib/core/tracker'
import { useUI } from './ui'
import styles from './plan-panel.module.css'

type Panel = ReturnType<typeof panels>[number]
type Row = Panel['rows'][number]

function failure(error: unknown) {
  return error instanceof Error ? error.message : 'Couldn’t save that change. Please try again.'
}

function PlanCard({ panel }: { panel: Panel }) {
  const { s, open, pick, now, update, toast } = useUI()
  const { attempt: a, archived, reviewDay } = panel
  const until = s.challenges?.retired?.[a.id] ?? a.lastDay
  const end = until < a.lastDay ? until : a.lastDay
  const day = now < a.start ? a.start : now > end ? end : now
  const [confirm, ask] = useState(false)
  const [error, fail] = useState('')
  function archive() {
    try {
      if (!update((s) => retire(s, a.id, now)))
        throw Error('Couldn’t archive this attempt. Check the sync status.')
      ask(false)
      toast('Attempt archived')
    } catch (err) {
      fail(failure(err))
    }
  }
  return (
    <article className={styles.card}>
      <div className={styles.head}>
        <h3>{a.plan.title}</h3>
        <em>{panel.status}</em>
      </div>
      <small>
        {end < a.start ? 'Archived before the start date' : fullDate(a.start) + ' – ' + fullDate(end)}
      </small>
      <p>{panel.progress}</p>
      {confirm ? (
        <>
          <p>Archive this attempt? You can still view earlier logs. You won’t be able to edit them.</p>
          <div className={styles.actions}>
            <button className="danger" onClick={archive}>
              Archive attempt
            </button>
            <button
              className="secondary"
              onClick={() => {
                ask(false)
                fail('')
              }}
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div className={styles.actions}>
          {reviewDay && !archived ? (
            <button className="link" onClick={() => pick(reviewDay)}>
              Review {label(reviewDay)} <ArrowRight size={15} />
            </button>
          ) : (
            end >= a.start && (
              <button className="link" onClick={() => pick(day)}>
                Open day <ArrowRight size={15} />
              </button>
            )
          )}
          <button onClick={() => open({ type: 'builder', draft: a.plan })}>
            <Copy size={15} /> Clone
          </button>
          {!archived && (
            <button onClick={() => ask(true)}>
              <Archive size={15} /> Archive
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="problem">
          {error}
        </p>
      )}
    </article>
  )
}

function Entry({ panel, row }: { panel: Panel; row: Row }) {
  const { d, now, update, toast } = useUI()
  const { attempt, archived } = panel
  const { task, options, amount, source, missed, canMiss } = row
  const [expanded, show] = useState(false)
  const [removing, confirmRemoval] = useState(false)
  const [error, fail] = useState('')
  const [value, set] = useState(String(amount || task.target))
  const selected = options.filter((o) => o.selected)
  const [links, choose] = useState(() => selected.map((o) => o.key))
  const check = task.kind === 'check'
  const met = amount >= task.target && !missed
  const readOnly = archived || d > now
  const available = options.filter((o) => !o.key.startsWith('outdoor:') || Number(value) >= 45)
  const removesOutdoor = selected.some((o) => o.key.startsWith('outdoor:') && Number(value) < 45)
  const removals = selected.filter((o) => !available.includes(o) || !links.includes(o.key))
  function save(amount: number, keys: string[], notice: string) {
    try {
      if (!update((s) => logEntry(s, attempt.id, task.id, d, amount, keys, now)))
        throw Error('No changes saved. Check the entry and try again.')
      show(false)
      fail('')
      toast(notice)
    } catch (e) {
      fail(failure(e))
    }
  }
  function mark() {
    try {
      if (!update((s) => markMiss(s, attempt.id, task.id, d, now)))
        throw Error('Couldn’t update this day. Reopen it and try again.')
      show(false)
      fail('')
      toast(missed ? 'Miss removed' : 'Miss recorded')
    } catch (e) {
      fail(failure(e))
    }
  }
  function edit() {
    confirmRemoval(false)
    set(String(amount || task.target))
    choose(selected.map((o) => o.key))
    fail('')
    show(!expanded)
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    const keys = available.filter((o) => links.includes(o.key)).map((o) => o.key)
    save(check ? 1 : Number(value), keys, 'Saved for ' + label(d))
  }
  return (
    <div className={styles.entry}>
      <button
        type="button"
        className={styles.summary}
        disabled={readOnly}
        aria-expanded={expanded}
        onClick={edit}
      >
        <span className={styles.tick} data-met={met} aria-hidden>
          {met && <Check size={16} strokeWidth={3} />}
        </span>
        <span className={styles.text}>
          <b>{task.title}</b>
          <small>
            {!task.required ? 'Optional · ' : ''}
            {row.detail}
          </small>
          {source ? (
            <small>
              <Link2 size={14} /> Linked from {source}
            </small>
          ) : selected.length > 0 ? (
            <small>
              <Link2 size={14} /> {selected.length} other {selected.length === 1 ? 'credit' : 'credits'}
            </small>
          ) : null}
        </span>
        <span className={styles.value} data-met={met} data-miss={missed}>
          {missed
            ? amount > 0 && !check
              ? 'Missed · ' + fmt(amount) + ' ' + task.unit
              : 'Missed'
            : check
              ? met
                ? 'Done'
                : 'Open'
              : fmt(amount) + ' / ' + fmt(task.target) + ' ' + task.unit}
        </span>
        {!readOnly && <ChevronDown size={16} />}
      </button>
      {expanded && !readOnly && (
        <div className={styles.editor}>
          {removing ? (
            <>
              <p>
                {selected.some((o) => o.key.startsWith('task:'))
                  ? 'Other challenges keep this activity and its linked credits.'
                  : 'This also removes the following credits.'}
              </p>
              {selected.map((o) => (
                <small key={o.key}>{o.title}</small>
              ))}
              <div className={styles.actions}>
                <button
                  type="button"
                  className="danger"
                  onClick={() => save(0, [], 'Removed from this task')}
                >
                  Confirm removal
                </button>
                <button type="button" className="secondary" onClick={() => confirmRemoval(false)}>
                  Cancel
                </button>
              </div>
            </>
          ) : source ? (
            <>
              <p>Change the amount in {source}. Unlinking only removes this task’s credit.</p>
              <button className="secondary" onClick={() => save(0, [], 'Task unlinked')}>
                <Unlink size={16} /> Unlink
              </button>
            </>
          ) : (
            <>
              {!missed && (
                <form onSubmit={submit} className={styles.form}>
                  {!check && (
                    <label>
                      {task.title} · total {task.unit} for {label(d)}
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0.001"
                        max={1e12}
                        step="any"
                        required
                        value={value}
                        onChange={(e) => {
                          set(e.target.value)
                          fail('')
                        }}
                      />
                    </label>
                  )}
                  {Number(value) < 45 &&
                    options.some((o) => o.key.startsWith('outdoor:')) &&
                    !removesOutdoor && (
                      <small>Walk at least 45 minutes outdoors to see the 75 Hard credit option.</small>
                    )}
                  {available.length > 0 && (
                    <fieldset className={styles.options}>
                      <legend>Also count this for</legend>
                      {available.map((o) => (
                        <label key={o.key} className="inline">
                          <input
                            type="checkbox"
                            checked={links.includes(o.key)}
                            onChange={(e) => {
                              choose(e.target.checked ? [...links, o.key] : links.filter((k) => k !== o.key))
                              fail('')
                            }}
                          />
                          {o.title}
                        </label>
                      ))}
                    </fieldset>
                  )}
                  {removesOutdoor && (
                    <p>Reducing this walk below 45 minutes clears its outdoor workout credit.</p>
                  )}
                  {!removesOutdoor && removals.length > 0 && <p>Saving unlinks the unchecked credits.</p>}
                  <div className={styles.actions}>
                    {(!check || !met || available.length > 0) && (
                      <button className="primary">{check && !met ? 'Mark complete' : 'Save changes'}</button>
                    )}
                    {amount > 0 && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={() =>
                          selected.length ? confirmRemoval(true) : save(0, [], 'Removed from this task')
                        }
                      >
                        Remove from this task
                      </button>
                    )}
                    <button type="button" onClick={edit}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
          {!removing && canMiss && (
            <div className={styles.miss}>
              <p>
                {missed
                  ? 'Undo the miss to correct a check-in.'
                  : 'A confirmed miss requires a new attempt for a strict finish.'}
              </p>
              <button className="link" onClick={mark}>
                {missed ? 'Undo miss' : 'I missed it'}
              </button>
            </div>
          )}
          {error && (
            <p className="problem" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function DayPlan({ panel }: { panel: Panel }) {
  const { d, pick } = useUI()
  const { attempt: a, rows, reviewDay } = panel
  return (
    <article className={styles.day}>
      <div className={styles.head}>
        <h3>{a.plan.title}</h3>
        <em>{panel.status}</em>
      </div>
      <p>{panel.progress}</p>
      {reviewDay && reviewDay !== d && !panel.archived && (
        <button className="link" onClick={() => pick(reviewDay)}>
          Review {label(reviewDay)} <ArrowRight size={15} />
        </button>
      )}
      {rows.length ? (
        rows.map((row) => (
          <Entry
            key={JSON.stringify([d, row.task.id, row.amount, row.options, row.source, row.missed])}
            panel={panel}
            row={row}
          />
        ))
      ) : (
        <small>Day off · No tasks scheduled</small>
      )}
    </article>
  )
}

export function PlanPanel({ mode }: { mode: 'today' | 'goals' }) {
  const { s, now, d, pilot, open } = useUI()
  if (!pilot) return null
  const goals = mode === 'goals'
  const all = panels(s, goals ? now : d, now)
  const visible = all.filter((p) => (goals ? !p.archived : p.active))
  const archived = all.filter((p) => p.archived)
  if (!goals && !visible.length) return null
  return (
    <section className={'panel stack ' + styles.panel}>
      <div className={styles.head}>
        <h2>Custom challenges</h2>
        {goals && (
          <button className="link" onClick={() => open({ type: 'builder' })}>
            <Plus size={17} /> Build challenge
          </button>
        )}
      </div>
      {goals && !visible.length && (
        <p>Choose walking, reading or focus, or build a schedule to fit your goals.</p>
      )}
      {visible.map((p) =>
        goals ? <PlanCard panel={p} key={p.attempt.id} /> : <DayPlan panel={p} key={p.attempt.id} />,
      )}
      {goals && archived.length > 0 && (
        <details>
          <summary>Past challenges · {archived.length}</summary>
          <div className="stack">
            {archived.map((p) => (
              <PlanCard panel={p} key={p.attempt.id} />
            ))}
          </div>
        </details>
      )}
    </section>
  )
}
