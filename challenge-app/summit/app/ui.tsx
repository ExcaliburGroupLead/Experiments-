'use client'
import { useRef, useEffect, createContext, useContext, type ReactNode } from 'react'
import {
  Check,
  Dumbbell,
  Trees,
  Droplets,
  Salad,
  BookOpen,
  Camera,
  HeartPulse,
  BriefcaseBusiness,
  Moon,
  Brain,
  PiggyBank,
  Music,
  PencilLine,
  Star,
  Target,
  CodeXml,
  X,
  Plus,
  ChevronLeft,
  ChevronRight,
  Frown,
  Annoyed,
  Meh,
  Smile,
  Laugh,
} from 'lucide-react'
import type { State, Habit, Item, Run, IconName } from '../lib/model'
import { range } from '../lib/model'
import { addDays } from '../lib/dates'
export const iconMap = {
  move: Dumbbell,
  outside: Trees,
  water: Droplets,
  food: Salad,
  book: BookOpen,
  photo: Camera,
  heart: HeartPulse,
  work: BriefcaseBusiness,
  moon: Moon,
  mind: Brain,
  money: PiggyBank,
  music: Music,
  pencil: PencilLine,
  star: Star,
  target: Target,
  code: CodeXml,
}
export const moods = [Frown, Annoyed, Meh, Smile, Laugh]
export const feels = ['Rough', 'Low', 'Okay', 'Good', 'Great']
export type Tab = 'Today' | 'Calendar' | 'Goals' | 'Insights' | 'Journal'
export type Modal =
  | { type: 'habit'; habit?: Habit; kind?: Habit['kind']; suggest?: Partial<Habit> }
  | { type: 'planner'; day?: string; goalId?: string }
  | { type: 'vision' | 'notebook' }
  | { type: 'break'; id: string }
  | { type: 'builder'; draft?: import('../lib/core/plan').Plan }
  | { type: 'challenge'; run?: Run }
  | { type: 'settings' }
  | { type: 'entry'; item: Item }
  | { type: 'journal'; date?: string }
  | { type: 'timer'; item: Item }
  | { type: 'photo'; item?: Item; photoId?: string }
  | { type: 'goal'; habit: Habit }
  | { type: 'date' }
export type UI = {
  s: State
  pilot: boolean
  recovery: () => Promise<string>
  update: (fn: (s: State) => State) => boolean
  now: string
  d: string
  pick: (day: string) => void
  open: (m: Modal | null) => void
  toast: (s: string) => void
  go: (tab: Tab) => void
  name: string
  status: string
  account: string
  photos: Record<string, string>
  savePhotos: (pics: Record<string, string | null>) => Promise<void>
  exportFile: (pics?: boolean) => void
  change: (item: Item, n: number, rest?: boolean) => void
}
export const Context = createContext<UI>(null!)
export const useUI = () => useContext(Context)
export function Logo() {
  return (
    <span className="brand">
      <svg viewBox="0 0 46 28" width="43" height="28" aria-hidden>
        <path
          d="M0 27 17 0l4.6 7.2L9 27zm13 0 15-24 16 24H27.5L23 20h8l-3-4.9L20.7 27Z"
          fill="currentColor"
        />
      </svg>
      <span>SUMMIT</span>
    </span>
  )
}
export function Art({ icon }: { icon: IconName }) {
  const I = iconMap[icon]
  return (
    <span className={'tile ' + icon}>
      <I size={22} />
    </span>
  )
}
export function Checkmark({ done }: { done: boolean }) {
  return (
    <span className={'tick' + (done ? ' checked' : '')}>{done && <Check size={17} strokeWidth={3} />}</span>
  )
}
export function Ring({ rate, n = 1, children }: { rate: number; n?: number; children?: ReactNode }) {
  const slots = Math.max(1, Math.min(40, n)),
    gap = slots > 1 ? 3.7 : 0
  return (
    <div className="ring">
      <svg viewBox="0 0 132 132" aria-hidden>
        {range(60).map((i) => (
          <path
            key={i}
            d={i % 5 ? 'M66 1v3' : 'M66 0v5'}
            stroke={i < Math.round(rate * 0.6) || i === 0 ? 'var(--acid)' : '#47494e'}
            strokeWidth={i % 5 ? 1 : 1.6}
            transform={'rotate(' + i * 6 + ' 66 66)'}
          />
        ))}
        {range(slots).map((i) => (
          <circle
            key={i}
            cx="66"
            cy="66"
            r="53"
            pathLength="360"
            fill="none"
            stroke={i < Math.round((slots * rate) / 100) ? 'var(--acid)' : '#313337'}
            strokeWidth="10"
            strokeDasharray={360 / slots - gap + ' 360'}
            transform={'rotate(' + (-90 + (i * 360) / slots + gap / 2) + ' 66 66)'}
          />
        ))}
      </svg>
      <div>
        {children ?? (
          <strong>
            {rate}
            <small>%</small>
          </strong>
        )}
      </div>
    </div>
  )
}
export function Bar({ rate }: { rate: number }) {
  return (
    <div
      className="bar"
      role="progressbar"
      aria-valuenow={rate}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Progress"
    >
      <div style={{ width: rate + '%' }} />
    </div>
  )
}
export function Sheet({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  const { open } = useUI(),
    ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    const active = document.activeElement as HTMLElement
    el.showModal()
    document.body.style.overflow = 'hidden'
    el.querySelector<HTMLElement>('[data-focus]')?.focus()
    return () => {
      el.close()
      document.body.style.overflow = ''
      active?.focus?.({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="modaltitle"
      onCancel={(e) => {
        e.preventDefault()
        open(null)
      }}
      onClick={(e) => {
        if (e.target === ref.current) open(null)
      }}
    >
      <section className="sheet">
        <header className="line">
          <h2 id="modaltitle">{title}</h2>
          <button type="button" aria-label="Close" className="icon" onClick={() => open(null)}>
            <X />
          </button>
        </header>
        <div className="body stack">
          {sub && <p>{sub}</p>}
          {children}
        </div>
      </section>
    </dialog>
  )
}
export function Add({ goal = false }: { goal?: boolean }) {
  const { open } = useUI()
  return (
    <button className="primary" onClick={() => open({ type: 'habit', kind: goal ? 'total' : 'check' })}>
      <Plus size={19} strokeWidth={2.4} />
      Add {goal ? 'goal' : 'habit'}
    </button>
  )
}
export function DateSwitch() {
  const { d, now, pick, open } = useUI()
  return (
    <div className="date-switch">
      <button className="icon" aria-label="Previous day" onClick={() => pick(addDays(d, -1))}>
        <ChevronLeft size={18} />
      </button>
      <button className="jump" onClick={() => (d === now ? open({ type: 'date' }) : pick(now))}>
        {d === now ? 'Today' : 'Go to today'}
      </button>
      <button className="icon" aria-label="Next day" onClick={() => pick(addDays(d, 1))}>
        <ChevronRight size={18} />
      </button>
    </div>
  )
}
export function Tabs<T extends string>({
  choices,
  chosen,
  onChange,
}: {
  choices: readonly T[]
  chosen: T
  onChange: (a: T) => void
}) {
  return (
    <div className="seg">
      {choices.map((k) => (
        <button type="button" key={k} onClick={() => onChange(k)} aria-pressed={chosen === k}>
          {k}
        </button>
      ))}
    </div>
  )
}
