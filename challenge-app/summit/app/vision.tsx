'use client'
import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Compass, Layers, LockKeyhole } from 'lucide-react'
import { uid, fullDate } from '../lib/model'
import { saveVision } from '../lib/core/planning'
import {
  type Vision,
  answerPrompt,
  canSnapshot,
  compareVision,
  emptyVision,
  exercises,
  putWish,
  removeSnapshot,
  removeWish,
  saveSnapshot,
  setCompletion,
  visionSummary,
  suggestedGoal,
} from '../lib/core/vision'
import { Checkmark, Sheet, useUI } from './ui'
import css from './vision.module.css'

const sections = ['Guide', 'Bucket list', 'Snapshots'] as const
type Section = (typeof sections)[number]
type Actions = { v: Vision; commit: (next: Vision) => boolean; goal: (text: string) => void }

export function VisionCard() {
  const { s, pilot, open } = useUI()
  if (!pilot) return null
  const { title } = visionSummary(s.vision ?? emptyVision())
  return (
    <button className={'panel ' + css.panel} onClick={() => open({ type: 'vision' })}>
      <span className={css.icon}>
        <Compass size={23} />
      </span>
      <span className={css.copy}>
        <strong>Vision</strong>
        <small>{title}</small>
      </span>
      <ChevronRight size={18} />
    </button>
  )
}

function Guide({ v, commit, goal }: Actions) {
  const [index, go] = useState(() =>
    Math.max(
      0,
      exercises.findIndex((e) => !v.answers[e.key]),
    ),
  )
  const prompt = exercises[index]
  const stored = v.answers[prompt.key]
  const [draft, edit] = useState<{ text: string; was: string }>()
  const text = draft?.text ?? stored
  const dirty = !!draft && draft.text.trim() !== stored
  const stale = dirty && draft?.was !== stored
  function next(i: number) {
    edit(undefined)
    go(i)
  }
  function save() {
    if (!stale && commit(answerPrompt(v, prompt.key, text))) edit(undefined)
  }
  return (
    <>
      <div className={css.steps} role="group" aria-label="Vision prompts">
        {exercises.map((e, i) => (
          <button
            key={e.key}
            aria-pressed={index === i}
            aria-label={e.name + (v.answers[e.key] ? ', answered' : '')}
            disabled={dirty}
            onClick={() => next(i)}
          >
            {v.answers[e.key] ? <Check size={17} className="accent" /> : i + 1}
          </button>
        ))}
      </div>
      <div className="inset stack">
        <strong className="accent">
          {index + 1} / {exercises.length} · {prompt.name}
        </strong>
        <h2 aria-live="polite">{prompt.question}</h2>
        <label>
          Your answer
          <textarea
            rows={4}
            maxLength={400}
            placeholder={prompt.example}
            value={text}
            onChange={(e) => edit({ text: e.target.value, was: draft?.was ?? stored })}
          />
        </label>
        {dirty ? (
          <>
            {stale && (
              <p role="alert" className={css.error}>
                This answer changed. Discard this edit to see the latest version.
              </p>
            )}
            <button className="primary" disabled={stale} onClick={save}>
              {text.trim() ? 'Save answer' : 'Clear answer'}
            </button>
            <button className={css.link} onClick={() => edit(undefined)}>
              Discard edit
            </button>
          </>
        ) : (
          <>
            {index + 1 < exercises.length && (
              <button className={stored ? 'primary' : 'secondary'} onClick={() => next(index + 1)}>
                {stored ? 'Next prompt' : 'Skip for now'}
              </button>
            )}
            {stored && (
              <button className="secondary" onClick={() => goal(stored)}>
                Make a goal
              </button>
            )}
          </>
        )}
      </div>
      <p>Any prompt is optional. A saved answer can become the starting point for a goal.</p>
    </>
  )
}

function Wish({ v, commit, goal, w }: Actions & { w: Vision['wishes'][number] }) {
  const { now } = useUI()
  const [open, setOpen] = useState(false)
  const [draft, edit] = useState<{ text: string; was: string }>()
  const done = !!w.completedOn
  const stale = draft && draft.was !== w.title
  return (
    <div className="inset stack">
      <div className="line">
        <button
          role="checkbox"
          aria-checked={done}
          className={css.check}
          onClick={() => commit(setCompletion(v, w.id, done ? undefined : now))}
        >
          <Checkmark done={done} />
          <span className={css.copy}>
            <b className={done ? css.done : undefined}>{w.title}</b>
            {w.completedOn && <small>Done {fullDate(w.completedOn)}</small>}
          </span>
        </button>
        <button
          aria-label={'Options for ' + w.title}
          aria-expanded={open}
          className={css.expand}
          onClick={() => setOpen(!open)}
        >
          {open ? <ChevronDown size={18} className="accent" /> : <ChevronRight size={18} />}
        </button>
      </div>
      {open &&
        (draft ? (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              if (!stale && draft.text.trim() && commit(putWish(v, w.id, draft.text))) edit(undefined)
            }}
          >
            <label>
              Edit idea
              <input
                value={draft.text}
                maxLength={120}
                onChange={(e) => edit({ ...draft, text: e.target.value })}
              />
            </label>
            {stale && (
              <p role="alert" className={css.error}>
                This idea was edited elsewhere. Cancel to see the newest version.
              </p>
            )}
            <button className="primary" disabled={stale || !draft.text.trim()}>
              Save idea
            </button>
            <button className={css.link} type="button" onClick={() => edit(undefined)}>
              Cancel
            </button>
          </form>
        ) : (
          <>
            <button className="secondary" onClick={() => goal(w.title)}>
              Make a goal
            </button>
            <button className={css.link} onClick={() => edit({ text: w.title, was: w.title })}>
              Edit idea
            </button>
            <button
              className="danger"
              onClick={() => {
                if (confirm('Remove this idea? Saved snapshots and goals will stay intact.'))
                  commit(removeWish(v, w.id))
              }}
            >
              Remove idea
            </button>
          </>
        ))}
    </div>
  )
}

function Bucket(actions: Actions) {
  const [text, edit] = useState('')
  const { v, commit } = actions
  const { total, done } = visionSummary(v)
  const full = total >= 150
  return (
    <>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim() || full) return
          if (commit(putWish(v, uid(), text))) edit('')
        }}
      >
        <label>
          Add to your bucket list
          <input
            value={text}
            onChange={(e) => edit(e.target.value)}
            placeholder="See the northern lights"
            maxLength={120}
          />
        </label>
        <button className="primary" disabled={!text.trim() || full}>
          Add idea
        </button>
      </form>
      {full && <p>Remove an idea to make space for another.</p>}
      {total > 0 && (
        <small aria-live="polite">
          {done} of {total} crossed off · Select a check to undo
        </small>
      )}
      {v.wishes.map((w) => (
        <Wish key={w.id} w={w} {...actions} />
      ))}
    </>
  )
}

function Snapshots({ v, commit }: Actions) {
  const { now } = useUI()
  const [open, select] = useState('')
  const hasContent = v.wishes.length > 0 || Object.values(v.answers).some(Boolean)
  const full = v.snapshots.length >= 60
  const canSave = canSnapshot(v) && !full
  function save() {
    if (commit(saveSnapshot(v, uid(), now))) select('')
  }
  return (
    <>
      <h2 className="flex">
        <Layers className="accent" size={20} />
        Keep a dated copy
      </h2>
      <p>Compare your saved answers and bucket list with an earlier version. Drafts stay out of snapshots.</p>
      <button className="primary" disabled={!canSave} onClick={save}>
        Save snapshot
      </button>
      {!canSave && (
        <small>
          {full
            ? 'Remove an older snapshot to save another.'
            : hasContent
              ? 'Your latest snapshot is up to date.'
              : 'Save an answer or add an idea first.'}
        </small>
      )}
      {v.snapshots.map((snap, i) => {
        const active = snap.id === open
        const { answered, total } = visionSummary(snap)
        const compared = active ? compareVision(snap, v) : null
        return (
          <div key={snap.id} className="inset stack">
            <button
              className={css.check}
              aria-expanded={active}
              onClick={() => select(active ? '' : snap.id)}
            >
              <span className={css.copy}>
                <b>
                  #{v.snapshots.length - i} · {fullDate(snap.day)}
                </b>
                <small>
                  {answered} {answered === 1 ? 'answer' : 'answers'} · {total}{' '}
                  {total === 1 ? 'idea' : 'ideas'}
                </small>
              </span>
              {active ? <ChevronDown size={20} className="accent" /> : <ChevronRight size={20} />}
            </button>
            {compared && (
              <>
                <strong className="accent">
                  {compared.changed} {compared.changed === 1 ? 'change' : 'changes'} since this snapshot
                </strong>
                {compared.rows.map((row) => (
                  <div key={row.title + row.id} className={css.entry}>
                    <small>{row.title}</small>
                    <span>{row.before || 'Not yet added'}</span>
                    {row.before !== row.after && (
                      <span className="accent">Now · {row.after || 'Removed'}</span>
                    )}
                  </div>
                ))}
                <button
                  className="danger"
                  onClick={() => {
                    if (
                      confirm(
                        'Delete this snapshot? Your current answers and bucket list will stay intact.',
                      ) &&
                      commit(removeSnapshot(v, snap.id))
                    )
                      select('')
                  }}
                >
                  Delete snapshot
                </button>
              </>
            )}
          </div>
        )
      })}
    </>
  )
}

export function VisionSheet() {
  const { s, open, pilot, update, toast, status } = useUI()
  const v = s.vision ?? emptyVision()
  const [section, choose] = useState<Section>('Guide')
  const [error, fail] = useState('')
  const message = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (error) message.current?.scrollIntoView({ block: 'center' })
  }, [error])
  if (!pilot) return null
  function commit(next: Vision) {
    if (s.version === 3 && status !== 'saved') {
      fail('Wait for sync to finish, then save again.')
      return false
    }
    try {
      const ok = update((current) => (current.vision === s.vision ? saveVision(current, next) : current))
      if (ok) {
        fail('')
        toast('Vision updated')
        return true
      }
    } catch {}
    fail('Couldn’t save. Check your sync status and backup size, then try again.')
    return false
  }
  function goal(text: string) {
    open({
      type: 'habit',
      kind: 'total',
      suggest: suggestedGoal(text),
    })
  }
  const props = { v, commit, goal }
  return (
    <Sheet title="Vision">
      <div role="group" aria-label="Vision sections" className={css.steps}>
        {sections.map((name) => (
          <button
            key={name}
            aria-pressed={section === name}
            onClick={() => {
              choose(name)
              fail('')
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <small className={css.privacy}>
        <LockKeyhole size={16} />
        {s.version === 3
          ? 'Your first save upgrades your account and keeps a recovery copy.'
          : 'Private to your account and included in JSON backups.'}
      </small>
      {error && (
        <p role="alert" className={css.error} ref={message}>
          {error}
        </p>
      )}
      <div hidden={section !== 'Guide'}>
        <div className="stack">
          <Guide {...props} />
        </div>
      </div>
      <div hidden={section !== 'Bucket list'}>
        <div className="stack">
          <Bucket {...props} />
        </div>
      </div>
      {section === 'Snapshots' && <Snapshots {...props} />}
    </Sheet>
  )
}
