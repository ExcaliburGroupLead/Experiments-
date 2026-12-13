// The data-driven challenge catalog. Adding a future preset = appending one
// ChallengeDef object here; every screen renders from this array.

interface TaskBase {
  id: string
  label: string
  sub?: string
  emoji: string
}

export type TaskDef =
  | (TaskBase & { type: 'boolean' })
  | (TaskBase & { type: 'counter'; target: number; step: number; unit: string })
  | (TaskBase & { type: 'photo' })

export interface ChallengeDef {
  id: string
  name: string
  tagline: string
  durationDays: number
  accent: { from: string; to: string }
  tasks: TaskDef[]
  /** 'reset' = strict, an incomplete past day prompts a restart. 'none' = misses just show. */
  failMode: 'reset' | 'none'
  /** e.g. 75 Soft: the workout task may be rested once per Mon–Sun week. */
  recovery?: { taskId: string; perWeek: 1 }
  rulesBlurb: string[]
}

export const GOALS_ACCENT = { from: '#7c5cff', to: '#b18cff' }

const HARD_75: ChallengeDef = {
  id: 'hard75',
  name: '75 Hard',
  tagline: 'Six daily tasks for 75 days, with strict restart rules.',
  durationDays: 75,
  accent: { from: '#ff4d2e', to: '#ff9a3d' },
  failMode: 'reset',
  tasks: [
    { id: 'diet', type: 'boolean', emoji: '🥗', label: 'Follow your diet', sub: 'No cheat meals, no alcohol' },
    { id: 'workout1', type: 'boolean', emoji: '🏋️', label: 'Workout #1 — 45 min', sub: 'Log after completing your workout' },
    { id: 'workout2', type: 'boolean', emoji: '🌳', label: 'Workout #2 — 45 min', sub: 'Must be outdoors' },
    { id: 'water', type: 'counter', emoji: '💧', label: 'Drink 1 gallon of water', sub: 'Plain water only', target: 128, step: 8, unit: 'oz' },
    { id: 'read', type: 'boolean', emoji: '📖', label: 'Read 10 pages', sub: 'Nonfiction or self-improvement' },
    { id: 'photo', type: 'photo', emoji: '📸', label: 'Progress photo', sub: 'Snap one every single day' },
  ],
  rulesBlurb: [
    'Six tasks, every single day, for 75 days.',
    'Two 45-minute workouts — one of them outdoors.',
    'A full gallon (128 oz) of water. No substitutions.',
    'Miss any task on any day and you go back to Day 1.',
    'Record a progress photo each day.',
    'This app groups check-ins by your device’s local calendar date, ending at midnight. Workout timing and reading are self-reported, not verified.',
  ],
}

const SOFT_75: ChallengeDef = {
  id: 'soft75',
  name: '75 Soft',
  tagline: 'Four daily tasks with flexible progress and a weekly rest day.',
  durationDays: 75,
  accent: { from: '#2dd4bf', to: '#6ee7a8' },
  failMode: 'none',
  recovery: { taskId: 'workout', perWeek: 1 },
  tasks: [
    { id: 'diet', type: 'boolean', emoji: '🥗', label: 'Eat well', sub: 'Drink only on social occasions' },
    { id: 'workout', type: 'boolean', emoji: '🏃', label: '45-min workout', sub: 'One rest day allowed per week' },
    { id: 'water', type: 'counter', emoji: '💧', label: 'Drink 3 liters of water', sub: 'A quarter liter at a time', target: 3, step: 0.25, unit: 'L' },
    { id: 'read', type: 'boolean', emoji: '📖', label: 'Read 10 pages', sub: 'Any book that grows you' },
  ],
  rulesBlurb: [
    'Four tasks a day for 75 days.',
    'One 45-minute workout daily, with one rest day a week.',
    '3 liters of water and 10 pages of reading, daily.',
    'Eat well; alcohol only on social occasions.',
    'No hard resets — missed days show, streaks restart, you keep going.',
  ],
}

export const CATALOG: ChallengeDef[] = [HARD_75, SOFT_75]

export function defById(id: string): ChallengeDef | undefined {
  return CATALOG.find((d) => d.id === id)
}

/** Format counter amounts: fractional steps get up to 2 trimmed decimals. */
export function formatAmount(n: number, step: number): string {
  if (step >= 1) return String(n)
  return n.toFixed(2).replace(/\.?0+$/, '')
}
