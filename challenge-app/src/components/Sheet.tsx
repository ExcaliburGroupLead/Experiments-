import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

interface Props {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  testid?: string
}

/** Bottom sheet with scrim; springs up from the bottom edge. */
export function Sheet({ open, onClose, title, children, testid }: Props) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/65"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="glass fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-md p-5 pb-9"
            style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 34 }}
            data-testid={testid}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15" />
            {title && <h3 className="display mb-4 text-xl uppercase tracking-wide">{title}</h3>}
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
