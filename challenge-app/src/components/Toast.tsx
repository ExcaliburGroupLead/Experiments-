import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useAppStore } from '../store/useAppStore'

export function Toast() {
  const toast = useAppStore((s) => s.toast)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => useAppStore.setState({ toast: null }), 2600)
    return () => clearTimeout(t)
  }, [toast])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-6">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            className="glass px-4 py-2.5 text-sm font-medium"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            role="status"
            aria-live="polite"
            data-testid="toast"
          >
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
