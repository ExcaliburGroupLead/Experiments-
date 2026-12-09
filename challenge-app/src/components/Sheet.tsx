import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'

interface Props {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  testid?: string
  restoreFocusRef?: RefObject<HTMLElement | null>
}

/** Bottom sheet with scrim; springs up from the bottom edge. */
export function Sheet({ open, onClose, title, children, testid, restoreFocusRef }: Props) {
  const panel = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const background = document.getElementById('root')
    const wasInert = background?.inert ?? false
    if (!panel.current?.contains(document.activeElement)) {
      const input = panel.current?.querySelector<HTMLInputElement>('input')
      if (input) input.focus()
      else panel.current?.focus()
    }
    if (background) background.inert = true
    return () => {
      if (background) background.inert = wasInert
      const target = restoreFocusRef?.current
      if (target?.isConnected) target.focus()
      else if (previous?.isConnected) previous.focus()
    }
  }, [open, restoreFocusRef])
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
    }
    if (event.key !== 'Tab') return
    const controls = Array.from(panel.current?.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select, textarea, a[href], [tabindex="0"]',
    ) ?? []).filter((element) => element.offsetParent !== null)
    const first = controls[0], last = controls.at(-1)
    if (!first) { event.preventDefault(); panel.current?.focus(); return }
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
      event.preventDefault(); last?.focus()
    } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panel.current)) {
      event.preventDefault(); first.focus()
    }
  }
  return createPortal(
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
            className="glass fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[calc(100dvh-1rem)] w-full max-w-md overflow-y-auto overscroll-contain p-5 pb-9"
            style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 34 }}
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            aria-label={title ? undefined : 'Challenge details'}
            tabIndex={-1}
            onKeyDown={onKeyDown}
            data-testid={testid}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15" />
            <button type="button" aria-label="Close dialog" onClick={onClose} className="absolute right-3 top-3 h-11 w-11 rounded-xl border border-white/15">×</button>
            {title && <h3 id={titleId} className="display mb-4 pr-12 text-xl uppercase tracking-wide">{title}</h3>}
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}
