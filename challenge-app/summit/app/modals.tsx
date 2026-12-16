'use client'
import { useState, useRef, useEffect, type FormEvent } from 'react'
import { Archive, ChevronRight, Download, Flag, RotateCcw } from 'lucide-react'
import { addDays } from '../lib/dates'
import { applyMove, checkMove, previewMove } from '../lib/core/schedule'
import { defById, CATALOG } from '../lib/challenges'
import { challengeStreak, tasksSatisfiedCount } from '../lib/logic'
import {
  type Run,
  type Item,
  range,
  label,
  fullDate,
  localDay,
  definition,
  newRun,
  runStats,
  closeRun,
  dayComplete,
  inHistory,
  backup,
} from '../lib/model'
import { useUI, Sheet, Bar, moods, feels, type Modal } from './ui'
import { downscaleToDataUrl } from '../lib/image'
import { verifyPhotos, download } from '../lib/photos'
import { PlannerSheet } from './planner'
import { VisionSheet } from './vision'
import { Notebook, RestSettings } from './extras'
import { plannerCsv } from '../lib/core/planning'
import { PlanBuilder } from './plan-builder'
import { challengeCsv, startPlan } from '../lib/core/tracker'
import { promote } from '../lib/core/archive'
import { GoalDetail, HabitForm, Entry } from './habits'

const dates = { min: '1900-01-01', max: '2199-12-31' }
function DatePicker() {
  const { d, pick, now } = useUI()
  const [day, set] = useState(d)
  return (
    <Sheet title="Jump to a date">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          pick(day)
        }}
      >
        <label>
          Date
          <input type="date" required {...dates} value={day} onChange={(e) => set(e.target.value)} />
        </label>
        <button className="primary">Open day</button>
      </form>
      <div className="flex pair">
        <button className="secondary" onClick={() => pick(addDays(d, -1))}>
          Previous day
        </button>
        <button className="secondary" onClick={() => pick(addDays(d, 1))}>
          Next day
        </button>
      </div>
      <button className="link" onClick={() => pick(now)}>
        Back to today
      </button>
    </Sheet>
  )
}
function Challenge({ run: r }: { run?: Run }) {
  const { now, update, open, pick, s, toast } = useUI()
  const available = CATALOG.filter((def) => !s.runs.some((r) => !r.archived && r.defId === def.id))
  const [kind, setKind] = useState<Run['defId']>(r?.defId || (available[0]?.id as Run['defId']) || 'hard75')
  const [start, set] = useState(r?.startDate || now)
  const [action, ask] = useState<'restart' | 'archive' | ''>('')
  const [detail, view] = useState('')
  const def = defById(kind)!
  const stat = r ? runStats(r, r.end || now) : null
  const duration = def.durationDays
  const { error, impact } = previewMove(r, start, duration, fullDate)
  const edit = (e: FormEvent) => {
    e.preventDefault()
    if (error || r?.archived || start === r?.startDate) return
    if (
      r &&
      Object.keys(r.days).length &&
      !confirm(
        'Move Day 1 to ' + fullDate(start) + '?\n\n' + (impact || 'Check-ins stay on their original dates.'),
      )
    )
      return
    let saved = false
    update((v) => {
      if (r) {
        const next = applyMove(v, r, start, duration, now)
        saved = next !== v
        return next
      }
      if (checkMove(undefined, start, duration).error || v.runs.some((a) => !a.archived && a.defId === kind))
        return v
      saved = true
      return { ...v, runs: [newRun(start, kind, now), ...v.runs] }
    })
    if (!saved) {
      open(null)
      toast('This attempt changed. Reopen it to review the dates.')
      return
    }
    pick(now)
    toast('Challenge scheduled for ' + fullDate(start))
  }
  const finish = () => {
    if (!r) return
    update((v) => closeRun(v, r.id, now, action === 'restart' ? newRun(now, r.defId, now) : undefined))
    pick(now)
    toast(action === 'restart' ? 'New attempt started' : 'Attempt archived')
  }
  if (action && r)
    return (
      <Sheet title={action === 'restart' ? 'Restart from day 1?' : 'Archive this attempt?'}>
        <p>
          The current attempt and its check-ins will stay in Goals → Archive.{' '}
          {action === 'restart' ? 'A new 75-day attempt begins today.' : ''} Your personal goals are
          unchanged.
        </p>
        <button className="primary" onClick={finish}>
          {action === 'restart' ? 'Restart today' : 'Archive attempt'}
        </button>
        <button className="secondary" onClick={() => ask('')}>
          Cancel
        </button>
      </Sheet>
    )
  const form = (
    <form className="stack" onSubmit={edit}>
      {!r && (
        <label>
          Challenge
          <select value={kind} onChange={(e) => setKind(e.target.value as Run['defId'])}>
            {available.map((def) => (
              <option key={def.id} value={def.id}>
                {def.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Start date
        <input
          type="date"
          required
          min={dates.min}
          max={addDays(dates.max, 1 - duration)}
          value={start}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {start && !error && (
        <p>
          Day {duration} falls on {fullDate(addDays(start, duration - 1))}.{' '}
          {start > now ? 'Check-ins before the start date count as practice only.' : ''}
        </p>
      )}
      {impact && <p role="status">{impact}</p>}
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      <button className="primary" disabled={!!error || r?.startDate === start}>
        {r ? 'Save start date' : 'Add challenge'}
      </button>
    </form>
  )
  return (
    <Sheet title={r ? def.name + (r.archived ? ' · Archive' : '') : 'New challenge'}>
      {r && stat ? (
        <>
          <div className="line">
            <b>
              {r.archived
                ? 'Archived'
                : stat.win
                  ? 'Complete'
                  : stat.ended
                    ? 'Ended'
                    : stat.practice
                      ? 'Practice mode'
                      : 'Day ' + stat.day}
            </b>
            <em>{stat.done} / 75 days</em>
          </div>
          <Bar rate={(stat.done / 75) * 100} />
          <p>
            {fullDate(r.startDate)} – {fullDate(addDays(r.startDate, 74))}
          </p>
          {r.archived && !r.end ? (
            <p>Partial history · The end date is unknown. Only logged days count.</p>
          ) : stat.practice ? (
            <p>Practice logs stay separate. The official counter starts at Day 1 on {label(r.startDate)}.</p>
          ) : (
            <p>
              {challengeStreak(def, r, r.end || now)} consecutive challenge days ·{' '}
              {stat.strict ? 'Strict rules' : 'Flexible tracking'}
            </p>
          )}
          {stat.strict && stat.fail && !r.archived && (
            <div className="warn">
              Day {stat.fail} is incomplete. Correct a missed check-in or restart if you missed a task.
              <br />
              <button onClick={() => ask('restart')}>Restart today</button>
            </div>
          )}
          <div className="run-days">
            {range(75).map((i) => {
              const k = addDays(r.startDate, i),
                met = dayComplete(r, k),
                eligible = inHistory(r, k),
                missed = eligible && !met && k < (r.end || now),
                disabled = !eligible && !(r.end === k && r.days[k])
              const state = met ? 'complete' : missed ? 'missed' : disabled ? 'unavailable' : 'open'
              return (
                <button
                  key={k}
                  title={fullDate(k)}
                  aria-label={'Day ' + (i + 1) + ', ' + fullDate(k) + ', ' + state}
                  disabled={disabled}
                  onClick={() => (r.archived ? view(k) : pick(k))}
                  className={(met ? 'success' : missed ? 'missed' : '') + (k === now ? ' current' : '')}
                >
                  {i + 1}
                </button>
              )
            })}
          </div>
          {r.archived && detail && (
            <div className="inset stack">
              <b>{fullDate(detail)}</b>
              <p>
                {tasksSatisfiedCount(def, r.days[detail])} of {def.tasks.length} tasks completed
              </p>
              {def.tasks.map((t) => {
                const entry = r.days[detail]?.[t.id]
                return (
                  <div className="line small" key={t.id}>
                    {t.label}
                    <b>
                      {t.type === 'counter'
                        ? (entry?.count || 0) + ' ' + t.unit
                        : entry?.done
                          ? 'Done'
                          : entry?.rest
                            ? 'Rest'
                            : '—'}
                    </b>
                  </div>
                )
              })}
            </div>
          )}
        </>
      ) : (
        form
      )}
      <details open={!r}>
        <summary>Challenge rules</summary>
        {kind === 'hard75' ? (
          <>
            <p>
              Follow your diet with no cheat meals or alcohol. Complete two uninterrupted 45-minute workouts,
              at least one outside. Leave at least 3–4 hours between workouts.
            </p>
            <p>
              Drink a gallon of plain water, read 10 pages of a nonfiction personal development book, and take
              a progress photo. The photo can stay in your camera roll.
            </p>
            <p>
              Missing any task means starting again on Day 1. Check-ins use your local day cutoff. Set it in
              Settings to match your sleep schedule.
            </p>
            <a href="https://help.andyfrisella.com/en-US/75-hard-154492" target="_blank" rel="noreferrer">
              Official 75 Hard FAQ
            </a>
          </>
        ) : (
          def.rulesBlurb.map((t) => <p key={t}>{t}</p>)
        )}
      </details>
      {r && !r.archived && (
        <>
          <details open={stat?.practice}>
            <summary>Change start date</summary>
            {form}
          </details>
          <details>
            <summary>Manage attempt</summary>
            <div className="stack">
              {r.defId === 'hard75' && (
                <label className="inline">
                  <input
                    type="checkbox"
                    checked={r.softMode}
                    onChange={() => {
                      update((v) => ({
                        ...v,
                        runs: v.runs.map((a) => (a.id === r.id ? { ...a, softMode: !a.softMode } : a)),
                      }))
                      open(null)
                    }}
                  />
                  Flexible tracking · Hide restart prompts
                </label>
              )}
              <button className="secondary" onClick={() => ask('restart')}>
                <RotateCcw size={17} />
                Restart from day 1
              </button>
              <button className="danger" onClick={() => ask('archive')}>
                <Archive size={17} />
                Archive attempt
              </button>
            </div>
          </details>
        </>
      )}
    </Sheet>
  )
}

function Timer({ x }: { x: Item }) {
  const { d, now, open, change, account } = useUI()
  const key = 'summit-clock-' + account + '-' + x.key + d
  const [end, set] = useState(() => {
    try {
      return Number(localStorage.getItem(key)) || 0
    } catch {
      return 0
    }
  })
  const [time, tick] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 500)
    return () => clearInterval(t)
  }, [])
  const left = end ? Math.max(0, Math.ceil((end - time) / 1000)) : 2700
  const run = (v: number) => {
    set(v)
    tick(Date.now())
    try {
      if (v) localStorage.setItem(key, String(v))
      else localStorage.removeItem(key)
    } catch {}
  }
  return (
    <Sheet title={x.title} sub={x.sub}>
      <div className="clock">
        {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}
      </div>
      <Bar rate={100 - left / 27} />
      {x.run?.defId === 'hard75' && (
        <p>
          Keep sessions continuous and allow 3–4 hours between workouts. Reopen this timer on this device to
          check the time remaining.
        </p>
      )}
      {d === now &&
        !x.run?.archived &&
        (!end ? (
          <button className="primary" onClick={() => run(Date.now() + 2700000)}>
            Start 45 minutes
          </button>
        ) : (
          <button className="secondary" onClick={() => run(0)}>
            Reset timer
          </button>
        ))}
      {d <= now && !x.run?.archived && (
        <button
          className={end && !left ? 'primary' : 'secondary'}
          onClick={() => {
            change(x, x.done ? 0 : 1)
            run(0)
            open(null)
          }}
        >
          {x.done ? 'Undo completion' : 'Log completed workout'}
        </button>
      )}
    </Sheet>
  )
}
function Reflection({ date }: { date?: string }) {
  const { s, d, now, open, update, toast, pilot } = useUI(),
    k = date || (d > now ? now : d)
  const original = s.journal[k]
  const [text, set] = useState(original?.note || ''),
    [mood, feel] = useState(original?.mood || 0),
    [rating, setRating] = useState(original?.rating)
  const save = (remove = false) => {
    if (remove && !confirm('Delete this reflection?')) return
    const saved = update((v) => {
      const journal = { ...v.journal }
      if (remove) delete journal[k]
      else journal[k] = { note: text.trim(), mood, ...(rating ? { rating } : {}) }
      return { ...(!remove && rating && v.version === 3 ? promote(v) : v), journal }
    })
    if (!saved) return toast('Wait for sync and try saving your entry again.')
    open(null)
    toast(remove ? 'Entry removed' : 'Reflection saved')
  }
  return (
    <Sheet title="Daily reflection" sub={fullDate(k)}>
      <div className="field">
        How did you feel?
        <div className="moods">
          {moods.map((I, i) => (
            <button
              key={i}
              aria-label={feels[i]}
              title={feels[i]}
              aria-pressed={mood === i + 1}
              onClick={() => feel(mood === i + 1 ? 0 : i + 1)}
            >
              <I size={23} />
            </button>
          ))}
        </div>
      </div>
      {pilot && (
        <div className="field" role="group" aria-label="Rate your day">
          <div className="line">
            Rate your day
            {rating ? <em>{rating}/10</em> : <small>Optional</small>}
          </div>
          <div className="moods">
            {Array.from({ length: 10 }, (_, i) => {
              const value = i + 1
              const selected = rating === value
              return (
                <button
                  key={value}
                  type="button"
                  aria-label={value + ' out of 10'}
                  aria-pressed={selected}
                  title={selected ? 'Clear the day rating' : value + ' out of 10'}
                  onClick={() => setRating(selected ? undefined : value)}
                >
                  {value}
                </button>
              )
            })}
          </div>
        </div>
      )}
      {rating && s.version === 3 ? (
        <small>Saving a rating upgrades this test record. A recovery copy stays in Settings.</small>
      ) : null}
      <label>
        Notes
        <textarea
          value={text}
          onChange={(e) => set(e.target.value)}
          placeholder="What went well? What will you change tomorrow?"
          rows={6}
          maxLength={3000}
        />
      </label>
      <button
        className="primary"
        disabled={(!mood && !text.trim() && !rating) || k > now}
        onClick={() => save()}
      >
        Save reflection
      </button>
      {original && (
        <button className="danger" onClick={() => save(true)}>
          Delete entry
        </button>
      )}
    </Sheet>
  )
}
function Photo({ x, id }: { x?: Item; id?: string }) {
  const { d, now, photos, savePhotos, change, open, toast, s } = useUI()
  const key = id || x!.run!.id + ':' + d,
    image = photos[key]
  const [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const upload = async (file?: File) => {
    if (!file || !x || busy) return
    wait(true)
    fail('')
    try {
      if (file.size > 32000000) throw Error()
      const img = await downscaleToDataUrl(file)
      if (!alive.current || now !== localDay(s.rollover)) return
      if (!img) throw Error()
      await savePhotos({ [key]: img })
      if (!alive.current) return
      change(x, 1)
      open(null)
      toast('Photo saved on this device')
    } catch {
      fail('Could not save the photo. Try a smaller JPEG or PNG and check browser storage.')
    } finally {
      wait(false)
    }
  }
  return (
    <Sheet title="Progress photo" sub={fullDate(key.slice(-10))}>
      {image && <img className="photo-big" src={image} alt="Progress" />}
      <p>
        Photos stay in this browser on this device. Only the checkmark syncs. You can keep your photo in your
        camera roll and just check it off here.
      </p>
      {error && <p className="problem">{error}</p>}
      {x && d <= now && !x.run?.archived && (
        <>
          <label>
            {busy ? 'Saving…' : image ? 'Replace photo' : 'Add a photo'}
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => {
                upload(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
          <button
            className="primary"
            disabled={busy}
            onClick={() => {
              change(x, x.done ? 0 : 1)
              open(null)
            }}
          >
            {x.done ? 'Undo check-in' : 'I took my photo'}
          </button>
        </>
      )}
      {image && (
        <button
          className="danger"
          disabled={busy}
          onClick={async () => {
            if (confirm('Remove this local photo? Your check-in will stay saved.'))
              try {
                await savePhotos({ [key]: null })
                open(null)
                toast('Photo removed')
              } catch {
                fail('Could not remove this image.')
              }
          }}
        >
          Remove local photo
        </button>
      )}
    </Sheet>
  )
}

function Settings() {
  const { s, now, name, status, open, toast, exportFile, savePhotos, pick, update, pilot, recovery } = useUI()
  const [profile, setName] = useState(s.profile),
    [diet, setDiet] = useState(s.diet),
    [book, setBook] = useState(s.book)
  const [roll, setRoll] = useState(s.rollover),
    [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [include, choose] = useState(false)
  const [pending, load] = useState<ReturnType<typeof backup> | null>(null)
  const token = useRef(0)
  useEffect(
    () => () => {
      token.current++
    },
    [],
  )
  const restore = async (file?: File) => {
    const current = ++token.current
    load(null)
    fail('')
    if (!file) return
    wait(true)
    try {
      if (file.size > 150000000) throw Error()
      const parsed = backup(await file.text())
      if (parsed.data.version === 4 && !pilot) {
        if (current === token.current)
          fail('Custom challenges are disabled on this account. Keep the file for the pilot.')
        return
      }
      if (s.version === 4) parsed.data = promote(parsed.data)
      if (new Blob([JSON.stringify(parsed.data)]).size > 1799900) throw Error()
      await verifyPhotos(parsed.photos)
      if (current === token.current) load(parsed)
    } catch {
      if (current === token.current)
        fail('Unable to read this backup. Check its format, size and images. Your records are unchanged.')
    } finally {
      if (current === token.current) wait(false)
    }
  }
  const confirmRestore = async () => {
    if (!pending || status !== 'saved' || busy) return
    wait(true)
    try {
      if (Object.keys(pending.photos).length) await savePhotos(pending.photos)
      if (!update(() => pending.data)) {
        fail('Unable to restore records. Wait for sync and check your backup size.')
        return
      }
      pick(localDay(pending.data.rollover))
      toast('Backup imported. Check the sync status before closing.')
    } catch {
      fail('Local photos could not be saved. Import canceled.')
    } finally {
      wait(false)
    }
  }
  const csv = () => {
    const rows = [['Date', 'Type', 'Name', 'Amount', 'Unit', 'Target', 'Status']]
    for (const r of s.runs) {
      const def = definition(r)
      for (const [d, day] of Object.entries(r.days))
        for (const t of def.tasks) {
          const x = day[t.id]
          if (!x) continue
          rows.push([
            d,
            def.name + (d < r.startDate ? ' practice' : '') + (r.archived ? ' (archived)' : ''),
            t.label,
            String(x.count ?? Number(x.done || x.rest || false)),
            t.type === 'counter' ? t.unit : '',
            String(t.type === 'counter' ? t.target : 1),
            x.rest ? 'Rest' : (t.type === 'counter' ? (x.count || 0) >= t.target : x.done) ? 'Done' : 'Open',
          ])
        }
    }
    s.habits.forEach((h) =>
      Object.entries(h.logs).forEach(([d, n]) =>
        rows.push([
          d,
          h.kind,
          h.title,
          String(n),
          h.unit,
          String(h.target),
          h.kind === 'total' ? 'Contribution' : n >= h.target ? 'Done' : 'Open',
        ]),
      ),
    )
    rows.push(...challengeCsv(s), ...plannerCsv(s))
    const escape = (x: string) => '"' + (/^[\s]*[=+@-]/.test(x) ? "'" : '') + x.replaceAll('"', '""') + '"'
    download(
      'Summit-logs-' + now + '.csv',
      rows.map((row) => row.map(escape).join(',')).join('\r\n'),
      'text/csv;charset=utf-8',
    )
  }
  return (
    <Sheet title="Settings">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          update((v) => ({
            ...v,
            profile: profile.trim(),
            rollover: roll,
            diet: diet.trim(),
            book: book.trim(),
          }))
          open(null)
          toast('Settings saved')
        }}
      >
        <label>
          Display name
          <input
            placeholder={name || 'Your name'}
            maxLength={60}
            value={profile}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Start a new day at
          <select value={roll} onChange={(e) => setRoll(Number(e.target.value))}>
            {range(7).map((i) => (
              <option value={i} key={i}>
                {i ? i + ':00 AM' : 'Midnight'} · Local time
              </option>
            ))}
          </select>
          <span>
            Choose a later cutoff for after-midnight sessions. You can also correct earlier dates in Calendar.
          </span>
        </label>
        <label>
          Diet plan
          <input
            value={diet}
            onChange={(e) => setDiet(e.target.value)}
            maxLength={220}
            placeholder="Your diet or nutrition goal"
          />
        </label>
        <label>
          Current book
          <input
            value={book}
            maxLength={120}
            onChange={(e) => setBook(e.target.value)}
            placeholder="Book title"
          />
        </label>
        <button className="primary">Save settings</button>
      </form>
      <hr />
      <h3>Challenges</h3>
      {s.runs
        .filter((r) => !r.archived)
        .map((r) => (
          <button className="row-link" key={r.id} onClick={() => open({ type: 'challenge', run: r })}>
            <Flag size={18} color="var(--acid)" />
            <div>
              {definition(r).name}
              <small>Starts {fullDate(r.startDate)}</small>
            </div>
            <ChevronRight size={18} />
          </button>
        ))}
      {s.runs.filter((r) => !r.archived).length < 2 && (
        <button className="secondary" onClick={() => open({ type: 'challenge' })}>
          Add challenge
        </button>
      )}
      <hr />
      <h3>Privacy & backups</h3>
      {s.version === 4 && (
        <button
          className="secondary"
          onClick={async () => {
            try {
              download('Summit-before-challenges.json', await recovery())
            } catch (e) {
              fail(e instanceof Error ? e.message : 'Unable to export the recovery copy.')
            }
          }}
        >
          Export pre-upgrade records without photos
        </button>
      )}
      <p>
        Habits, reflections and goals sync privately when you’re online. Photos and timers stay in this
        browser. Keep this tab open until your changes sync.
      </p>
      <div className="flex small">
        <span className={'lamp ' + status} />
        {status === 'saved' ? 'Synced privately' : status} ·{' '}
        {Math.round(new Blob([JSON.stringify(s)]).size / 1000)} / 1,800 KB
      </div>
      <label className="inline">
        <input type="checkbox" checked={include} onChange={(e) => choose(e.target.checked)} />
        Include local photos in backup
      </label>
      <p>Backups contain personal data in plain text. Keep them private.</p>
      <button className="secondary" onClick={() => exportFile(include)}>
        <Download size={17} />
        Export backup
      </button>
      <button className="secondary" onClick={csv}>
        Export check-ins as CSV
      </button>
      <label>
        Import backup
        <input
          type="file"
          disabled={busy}
          accept=".json,application/json"
          onChange={(e) => {
            restore(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <span>Accepts Summit, Challenge Tracker v2 and original 75 Hard JSON files.</span>
      </label>
      {busy && <p>Processing backup…</p>}
      {error && <p className="problem">{error}</p>}
      {pending && (
        <div className="inset stack">
          <h3>Replace current progress?</h3>
          <p>
            This will replace synced records across your devices with{' '}
            {pending.data.runs.length + (pending.data.challenges?.attempts.length ?? 0)} challenges,{' '}
            {pending.data.habits.length} habits and goals, {pending.data.planner?.tasks.length ?? 0} tasks,{' '}
            {pending.data.pages?.length ?? 0} pages, {pending.data.vision?.wishes.length ?? 0} wishes and{' '}
            {Object.keys(pending.data.journal).length} journal entries. {Object.keys(pending.photos).length}{' '}
            photos will be imported on this device. Export a backup first.
          </p>
          <button className="danger" disabled={busy || status !== 'saved'} onClick={confirmRestore}>
            Replace and sync
          </button>
          <button className="secondary" disabled={busy} onClick={() => load(null)}>
            Cancel import
          </button>
        </div>
      )}
    </Sheet>
  )
}
function BuildChallenge({ m }: { m: Extract<Modal, { type: 'builder' }> }) {
  const { s, now, update, pick, toast, open, status, pilot } = useUI()
  const [error, fail] = useState('')
  return (
    <Sheet title="Challenge builder">
      {pilot && (
        <PlanBuilder
          draft={m.draft}
          now={now}
          cutoff={s.rollover}
          willUpgrade={s.version === 3}
          onCancel={() => open(null)}
          onStart={(a) => {
            if (status !== 'saved') return fail('Wait for sync to finish and try again.')
            try {
              if (!update((before) => startPlan(before, a)))
                return fail('Unable to start. Check sync and backup size before retrying.')
              pick(now < a.start ? a.start : now > a.lastDay ? a.lastDay : now)
              toast('Challenge added')
            } catch {
              fail('Check the rules and try again.')
            }
          }}
        />
      )}
      {!pilot && <p>Custom challenges are disabled for this account.</p>}
      {error && (
        <p role="alert" className="problem">
          {error}
        </p>
      )}
    </Sheet>
  )
}

export function Modals({ m }: { m: Modal }) {
  switch (m.type) {
    case 'planner':
      return <PlannerSheet day={m.day} goalId={m.goalId} />
    case 'vision':
      return <VisionSheet />
    case 'break':
      return <RestSettings id={m.id} />
    case 'notebook':
      return <Notebook />
    case 'builder':
      return <BuildChallenge m={m} />
    case 'date':
      return <DatePicker />
    case 'habit':
      return <HabitForm m={m} />
    case 'goal':
      return <GoalDetail habit={m.habit} />
    case 'entry':
      return <Entry x={m.item} />
    case 'challenge':
      return <Challenge run={m.run} />
    case 'settings':
      return <Settings />
    case 'photo':
      return <Photo x={m.item} id={m.photoId} />
    case 'timer':
      return <Timer x={m.item} />
    case 'journal':
      return <Reflection date={m.date} />
  }
}
