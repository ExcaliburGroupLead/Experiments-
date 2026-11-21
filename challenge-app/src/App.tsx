import { useEffect } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { useAppStore } from './store/useAppStore'
import { msToNextMidnight } from './lib/dates'
import { TodayScreen } from './screens/TodayScreen'
import { ExploreScreen } from './screens/ExploreScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { ChallengeDetailScreen } from './screens/ChallengeDetailScreen'
import { TabBar } from './components/TabBar'
import { Toast } from './components/Toast'

const screenVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
}

export default function App() {
  const storageSaving = useAppStore((s) => s.storageSaving)
  const storageError = useAppStore((s) => s.storageError)
  const route = useAppStore((s) => s.route)
  const refreshToday = useAppStore((s) => s.refreshToday)

  // Day rollover: re-derive `today` when the app regains focus and just past
  // local midnight (visibilitychange covers throttled background timers).
  useEffect(() => {
    refreshToday()
    const onVis = () => {
      if (!document.hidden) refreshToday()
    }
    document.addEventListener('visibilitychange', onVis)
    let timer: ReturnType<typeof setTimeout>
    const arm = () => {
      timer = setTimeout(() => {
        refreshToday()
        arm()
      }, msToNextMidnight())
    }
    arm()
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      clearTimeout(timer)
    }
  }, [refreshToday])

  const key = route.tab === 'challenge' ? `challenge-${route.instanceId}` : route.tab

  return (
    <MotionConfig reducedMotion="user">
      <div className="ambient" aria-hidden />
      <main className="mx-auto min-h-dvh w-full max-w-md px-4 pb-32 pt-4">
        {storageSaving && <p role="status" className="mb-2 text-sm text-mute">Saving progress…</p>}
        {storageError && <div role="alert" className="mb-4 rounded-xl border border-bad/50 bg-black/80 p-4 text-sm" data-testid="storage-error">
          <p>{storageError}</p>
          <button className="mt-2 underline" onClick={() => useAppStore.getState().navigate({ tab: 'settings' })}>Open Settings</button>
        </div>}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={key}
            variants={screenVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            {route.tab === 'today' && <TodayScreen />}
            {route.tab === 'explore' && <ExploreScreen />}
            {route.tab === 'settings' && <SettingsScreen />}
            {route.tab === 'challenge' && <ChallengeDetailScreen instanceId={route.instanceId} />}
          </motion.div>
        </AnimatePresence>
      </main>
      <TabBar />
      <Toast />
    </MotionConfig>
  )
}
