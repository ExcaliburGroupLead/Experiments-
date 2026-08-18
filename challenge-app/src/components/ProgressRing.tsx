import { useId, type ReactNode } from 'react'
import { motion } from 'framer-motion'

interface Props {
  progress: number // 0..1
  size?: number
  stroke?: number
  glow?: boolean
  children?: ReactNode
  testid?: string
}

/** Gradient progress ring driven by the surrounding accent scope (--acc-from/to). */
export function ProgressRing({ progress, size = 64, stroke = 6, glow, children, testid }: Props) {
  const id = useId()
  const p = Math.min(1, Math.max(0, progress))
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r

  return (
    <div
      className={'relative shrink-0' + (glow ? ' accent-glow' : '')}
      style={{ width: size, height: size }}
      data-testid={testid}
      data-progress={p.toFixed(3)}
    >
      <svg width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - p) }}
          transition={{ type: 'spring', stiffness: 60, damping: 16 }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--acc-from)" />
            <stop offset="100%" stopColor="var(--acc-to)" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}
