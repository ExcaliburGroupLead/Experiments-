import { useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

/** Lightweight celebratory burst — ~24 particles, deterministic layout,
 *  renders nothing under reduced motion. Parent must be position:relative. */
export function Confetti({ colors }: { colors: string[] }) {
  const reduced = useReducedMotion()
  const parts = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        id: i,
        angle: (i / 24) * Math.PI * 2 + (i % 3) * 0.35,
        dist: 60 + ((i * 37) % 90),
        size: 5 + ((i * 13) % 7),
        rot: ((i * 97) % 360) - 180,
        color: colors[i % colors.length],
      })),
    [colors],
  )

  if (reduced) return null

  return (
    <div className="pointer-events-none absolute inset-0" data-testid="confetti">
      {parts.map((p) => (
        <motion.div
          key={p.id}
          className="absolute left-1/2 top-1/4 rounded-[2px]"
          style={{ width: p.size, height: p.size * 1.6, background: p.color }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{
            x: Math.cos(p.angle) * p.dist,
            y: Math.sin(p.angle) * p.dist - 46,
            opacity: 0,
            rotate: p.rot,
          }}
          transition={{ duration: 1.1, ease: 'easeOut' }}
        />
      ))}
    </div>
  )
}
