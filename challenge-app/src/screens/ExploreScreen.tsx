import { useState } from 'react'
import { motion } from 'framer-motion'
import { CATALOG, type ChallengeDef } from '../lib/challenges'
import { useAppStore } from '../store/useAppStore'
import { Sheet } from '../components/Sheet'
import { accentStyle } from '../components/ChallengeSection'
import { itemVariants, listVariants } from '../components/TaskRow'

export function ExploreScreen() {
  const instances = useAppStore((s) => s.instances)
  const startChallenge = useAppStore((s) => s.startChallenge)
  const [selected, setSelected] = useState<ChallengeDef | null>(null)

  const inProgress = (defId: string) =>
    Object.values(instances).some((i) => i.defId === defId && !i.archived)

  return (
    <div className="grid gap-4">
      <header className="px-1 pt-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-mute">Explore</p>
        <h1 className="display mt-1 text-3xl uppercase leading-none">Pick your battle</h1>
      </header>

      <motion.div className="grid gap-4" variants={listVariants} initial="hidden" animate="show">
        {CATALOG.map((def) => {
          const started = inProgress(def.id)
          return (
            <motion.button
              key={def.id}
              variants={itemVariants}
              whileTap={{ scale: 0.985 }}
              whileHover={{ y: -2 }}
              onClick={() => setSelected(def)}
              className="glass relative overflow-hidden p-5 text-left"
              style={accentStyle(def)}
              data-testid={`explore-card-${def.id}`}
            >
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-1"
                style={{ background: 'linear-gradient(90deg, var(--acc-from), var(--acc-to))' }}
              />
              <div
                className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full opacity-25 blur-2xl"
                style={{ background: 'linear-gradient(135deg, var(--acc-from), var(--acc-to))' }}
              />
              <div className="flex items-start justify-between gap-3">
                <h2 className="display text-3xl uppercase leading-none">
                  {def.name.split(' ')[0]} <span className="accent-text">{def.name.split(' ').slice(1).join(' ')}</span>
                </h2>
                {started ? (
                  <span
                    className="rounded-lg border border-white/15 px-2 py-1 text-[11px] font-bold text-mute"
                    data-testid={`in-progress-${def.id}`}
                  >
                    In progress ✓
                  </span>
                ) : (
                  <span className="accent-chip rounded-lg px-2 py-1 text-[11px] font-bold">Start →</span>
                )}
              </div>
              <p className="mt-2 max-w-[34ch] text-sm text-mute">{def.tagline}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold text-mute">
                <span className="glass-inset px-2 py-1">{def.durationDays} days</span>
                <span className="glass-inset px-2 py-1">{def.tasks.length} daily tasks</span>
                <span className="glass-inset px-2 py-1">
                  {def.failMode === 'reset' ? 'strict — miss = Day 1' : 'flexible'}
                </span>
              </div>
            </motion.button>
          )
        })}

        <motion.div variants={itemVariants} className="glass p-5 text-center text-sm text-mute">
          More challenges are coming. Meanwhile, anything can be a{' '}
          <span className="font-semibold text-ink">daily goal</span> — add your own from Today.
        </motion.div>
      </motion.div>

      <Sheet
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.name}
        testid="explore-sheet"
      >
        {selected && (
          <div style={accentStyle(selected)}>
            <p className="text-sm text-mute">{selected.tagline}</p>
            <ul className="mt-4 grid gap-2.5">
              {selected.rulesBlurb.map((r, i) => (
                <li key={i} className="flex gap-2.5 text-sm">
                  <span className="accent-text font-bold">▸</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
            {inProgress(selected.id) ? (
              <p className="glass-inset mt-5 px-4 py-3 text-center text-sm font-semibold text-mute">
                Already in progress — go crush today's tasks ⚡
              </p>
            ) : (
              <button
                className="accent-chip mt-5 w-full rounded-xl px-4 py-3.5 text-sm font-bold"
                data-testid={`start-${selected.id}`}
                onClick={() => {
                  startChallenge(selected.id)
                  setSelected(null)
                }}
              >
                Start today — Day 1
              </button>
            )}
          </div>
        )}
      </Sheet>
    </div>
  )
}
