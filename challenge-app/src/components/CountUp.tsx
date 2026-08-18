import { useEffect, useRef } from 'react'
import { animate, useReducedMotion } from 'framer-motion'

interface Props {
  value: number
  format?: (n: number) => string
  className?: string
}

/** Animated number that counts to `value`; renders instantly under reduced motion. */
export function CountUp({ value, format, className }: Props) {
  const fmt = format ?? String
  const reduced = useReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const prev = useRef(value)

  useEffect(() => {
    const from = prev.current
    prev.current = value
    if (!ref.current) return
    if (reduced || from === value) {
      ref.current.textContent = fmt(value)
      return
    }
    const ctrl = animate(from, value, {
      duration: 0.6,
      ease: 'easeOut',
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = fmt(Math.round(v))
      },
    })
    return () => ctrl.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduced])

  return (
    <span ref={ref} className={className}>
      {fmt(value)}
    </span>
  )
}
