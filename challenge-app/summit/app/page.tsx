'use client'
import { useEffect, useRef, useState } from 'react'
import {
  LayoutGrid,
  CalendarDays,
  Target,
  ChartNoAxesColumn,
  BookOpen,
  Sun,
  Moon,
  Sunset,
  Sunrise,
  UserRound,
  Settings,
  CloudOff,
} from 'lucide-react'
import { type State, initial, validate, localDay, label, record, historySummary, items } from '../lib/model'
import { useSync } from '../lib/useSync'
import { getPhotos, storePhotos, download } from '../lib/photos'
import { type Tab, type Modal, type UI, Logo, Add, DateSwitch, Context } from './ui'
import { Today } from './today'
import { Views } from './views'
import { Modals } from './modals'

const nav = {
  Today: LayoutGrid,
  Calendar: CalendarDays,
  Goals: Target,
  Insights: ChartNoAxesColumn,
  Journal: BookOpen,
}
const captions = {
  Calendar: 'Check-ins and history',
  Goals: 'Your 2027 plan',
  Insights: 'Trends and consistency',
  Journal: 'Notes and progress photos',
}
export default function Home() {
  const sync = useSync(initial, validate)
  const [undoEdit, remember] = useState<{ before: State; after: State }>()
  const { data: s, account, status, update } = sync
  const [tab, setTab] = useState<Tab>('Today'),
    [date, setDate] = useState(''),
    [m, open] = useState<Modal | null>(null)
  const [clock, setClock] = useState(() => new Date()),
    [photos, setPics] = useState<Record<string, string>>({})
  const [message, msg] = useState(''),
    delay = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const toast = (t: string) => {
    clearTimeout(delay.current)
    msg(t)
    delay.current = setTimeout(() => msg(''), 3200)
  }
  const now = localDay(s?.rollover, clock),
    d = date || now
  const previous = useRef('')
  useEffect(() => {
    const refresh = () => setClock(new Date())
    const timer = setInterval(refresh, 12000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  useEffect(() => {
    if (previous.current && now !== previous.current) {
      open(null)
      setDate('')
      toast('A new day has started.')
    }
    previous.current = now
  }, [now])
  useEffect(() => {
    if (!account) return
    let dead = false
    const refresh = () =>
      getPhotos(account)
        .then((x) => {
          if (!dead) setPics(x)
        })
        .catch(() => toast('Local photos unavailable in this browser.'))
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      dead = true
      window.removeEventListener('focus', refresh)
    }
  }, [account])
  if (!s || !account)
    return (
      <div className="splash">
        <Logo />
        {status === 'loading' ? (
          <div className="spinner" />
        ) : (
          <>
            <p>{sync.error}</p>
            <button className="primary" onClick={sync.retry}>
              Retry sync
            </button>
          </>
        )}
      </div>
    )
  const name = s.profile || sync.name
  const first = name.trim().split(/\s+/)[0],
    initials = name
      .trim()
      .split(/\s+/)
      .map((x) => x[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
  const hour = clock.getHours()
  const part = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'
  const TimeIcon = hour < 5 || hour > 19 ? Moon : hour < 9 ? Sunrise : hour < 17 ? Sun : Sunset
  const go = (t: Tab) => {
    setTab(t)
    open(null)
    if (t === 'Today') setDate('')
    window.scrollTo({ top: 0 })
  }
  const pick = (day: string) => {
    if (day < '1900-01-01' || day > '2199-12-31') return
    setTab('Today')
    setDate(day === now ? '' : day)
    open(null)
    window.scrollTo({ top: 0 })
  }
  const savePhotos = async (p: Record<string, string | null>) => {
    await storePhotos(account, p)
    setPics(await getPhotos(account))
  }
  function exportFile(withPhotos = false) {
    const pics = Object.fromEntries(
      Object.entries(photos).filter(([k]) => s!.runs.some((r) => k.startsWith(r.id + ':'))),
    )
    download(
      'Summit-' + now + '.json',
      JSON.stringify({ format: 'summit-' + s!.version, data: s, photos: withPhotos ? pics : {} }),
    )
  }
  const change: UI['change'] = (x, n, rest = false) => {
    if (d > localDay(s.rollover) || (!date && now !== localDay(s.rollover))) {
      open(null)
      setClock(new Date())
      toast('Check the date and try again.')
      return
    }
    if (n > 1e12 || n < 0 || !Number.isFinite(n)) {
      toast('Use an amount between 0 and 1 trillion.')
      return
    }
    update((value) => {
      const live = items(value, d).find((t) => t.key === x.key)
      if (!live || x.value !== live.value || x.rest !== live.rest || live.target !== x.target) {
        toast('This record changed. Reopen it to continue.')
        return value
      }
      const next = record(value, d, live, n, rest)
      if (!x.done && historySummary(next, d).full) toast('All habits complete. Nice work!')
      return next
    })
  }
  const view: UI = {
    s,
    pilot: sync.pilot || s.version === 4,
    recovery: sync.recovery,
    account,
    name,
    now,
    d,
    photos,
    status,
    savePhotos,
    update(fn) {
      let pair: { before: State; after: State } | undefined
      const ok = update((before) => {
        const after = fn(before)
        if (before.version === 4 && before.challenges !== after.challenges && !m) pair = { before, after }
        return after
      })
      if (ok) remember(pair)
      return ok
    },
    toast,
    go,
    open,
    pick,
    exportFile,
    change,
  }
  return (
    <Context.Provider value={view}>
      <header className="top">
        <div className="wrap">
          <button aria-label="Summit home" onClick={() => go('Today')}>
            <Logo />
          </button>
          <nav>
            {(Object.keys(nav) as Tab[]).map((t) => {
              const I = nav[t]
              return (
                <button key={t} aria-current={tab === t ? 'page' : undefined} onClick={() => go(t)}>
                  <I size={18} />
                  {t}
                </button>
              )
            })}
          </nav>
          <div className="account">
            <button aria-label="Settings" className="icon" onClick={() => open({ type: 'settings' })}>
              <Settings size={20} />
            </button>
            <span className="divider" />
            <button
              className="avatar"
              aria-label="Profile and data"
              onClick={() => open({ type: 'settings' })}
            >
              {initials || <UserRound size={19} />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {sync.error && (
          <div className="warn">
            <CloudOff size={18} />
            {sync.error}
            <div className="flex">
              <button onClick={() => exportFile()}>Back up edits</button>
              {status === 'conflict' ? (
                <button
                  onClick={() => {
                    if (confirm('Discard unsaved edits on this device and load the cloud copy?')) {
                      open(null)
                      sync.reload()
                    }
                  }}
                >
                  Load cloud copy
                </button>
              ) : (
                <button onClick={sync.retry}>Retry</button>
              )}
            </div>
          </div>
        )}
        <div className="page-heading">
          <div>
            {tab === 'Today' ? (
              <>
                <button className="date-label" onClick={() => open({ type: 'date' })}>
                  <TimeIcon size={17} />
                  {label(d, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                </button>
                <h1>
                  {d === now ? (
                    <>
                      <span className="long-greeting">
                        Good {part}
                        {first ? ', ' + first : ''}
                      </span>
                      <span className="short-greeting">{first ? 'Hey, ' + first : 'Good ' + part}</span>
                    </>
                  ) : d < now ? (
                    'Daily log'
                  ) : (
                    'Day preview'
                  )}
                  <span>.</span>
                </h1>
              </>
            ) : (
              <>
                <div className="date-label">{captions[tab]}</div>
                <h1>
                  {tab}
                  <span>.</span>
                </h1>
              </>
            )}
          </div>
          <div className="actions">
            {tab === 'Today' && <DateSwitch />}
            {tab === 'Journal' ? (
              <button className="primary" onClick={() => open({ type: 'journal' })}>
                Write entry
              </button>
            ) : (
              <Add goal={tab === 'Goals'} />
            )}
          </div>
        </div>
        {undoEdit?.after === s && (
          <div className="line inset">
            <span>Last challenge change</span>
            <button
              className="secondary"
              onClick={() => {
                if (update((v) => (v === undoEdit.after ? undoEdit.before : v))) {
                  remember(undefined)
                  toast('Challenge change undone')
                }
              }}
            >
              Undo
            </button>
          </div>
        )}
        {tab === 'Today' ? <Today key={d} /> : <Views tab={tab} key={tab} />}
        <footer>
          <button onClick={() => open({ type: 'settings' })}>
            <span className={'lamp ' + status} />
            {status === 'saving' ? 'Saving…' : status === 'saved' ? 'Synced privately' : 'Unsaved changes'}
          </button>
          <span>Summit · {now.slice(0, 4)}</span>
        </footer>
      </main>
      {m && <Modals key={m.type} m={m} />}
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </Context.Provider>
  )
}
