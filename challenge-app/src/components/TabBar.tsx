import { motion } from 'framer-motion'
import { useAppStore, type Route } from '../store/useAppStore'

const TABS: { tab: Exclude<Route['tab'], 'challenge'>; label: string; icon: string }[] = [
  { tab: 'today', label: 'Today', icon: '⚡' },
  { tab: 'explore', label: 'Explore', icon: '🧭' },
  { tab: 'settings', label: 'Settings', icon: '⚙️' },
]

export function TabBar() {
  const route = useAppStore((s) => s.route)
  const navigate = useAppStore((s) => s.navigate)
  const active = route.tab === 'challenge' ? 'today' : route.tab

  return (
    <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-4">
      <div className="glass flex w-full max-w-md items-center justify-around px-2 py-2">
        {TABS.map(({ tab, label, icon }) => {
          const isActive = active === tab
          return (
            <button
              key={tab}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => navigate({ tab })}
              className="relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-2 py-1.5"
              data-testid={`tab-${tab}`}
            >
              {isActive && (
                <motion.span
                  layoutId="tab-pill"
                  className="absolute inset-0 rounded-xl bg-white/10"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative text-base leading-none">{icon}</span>
              <span
                className={
                  'relative text-[11px] font-semibold ' + (isActive ? 'text-ink' : 'text-mute')
                }
              >
                {label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
