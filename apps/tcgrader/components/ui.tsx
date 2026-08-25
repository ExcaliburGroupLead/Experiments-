import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { gradeColor, gradeLabel } from "@/lib/format";

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/* ---------- Buttons ---------- */

const BTN_BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-400 disabled:opacity-50 disabled:pointer-events-none";

const BTN_VARIANTS = {
  primary: "bg-brand-500 text-white hover:bg-brand-400 shadow-glow",
  gradient: "bg-brand-gradient text-white hover:opacity-90",
  secondary: "bg-ink-800 text-slate-100 hover:bg-ink-700 border border-ink-700",
  ghost: "text-slate-300 hover:text-white hover:bg-ink-800",
  danger: "bg-danger/15 text-danger hover:bg-danger/25 border border-danger/30",
} as const;

const BTN_SIZES = {
  sm: "text-xs px-3 py-1.5",
  md: "text-sm px-4 py-2",
  lg: "text-base px-6 py-3",
} as const;

type BtnVariant = keyof typeof BTN_VARIANTS;
type BtnSize = keyof typeof BTN_SIZES;

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: BtnVariant; size?: BtnSize }) {
  return (
    <button
      className={cx(BTN_BASE, BTN_VARIANTS[variant], BTN_SIZES[size], className)}
      {...props}
    />
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  href,
  ...props
}: ComponentProps<typeof Link> & { variant?: BtnVariant; size?: BtnSize }) {
  return (
    <Link
      href={href}
      className={cx(BTN_BASE, BTN_VARIANTS[variant], BTN_SIZES[size], className)}
      {...props}
    />
  );
}

/* ---------- Surfaces ---------- */

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cx(
        "rounded-xl border border-ink-700/60 bg-ink-850 shadow-card",
        className
      )}
    >
      {children}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  center,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  center?: boolean;
}) {
  return (
    <div className={cx("max-w-2xl", center && "mx-auto text-center")}>
      {eyebrow && (
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-brand-400">
          {eyebrow}
        </p>
      )}
      <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
        {title}
      </h2>
      {subtitle && <p className="mt-3 text-sm leading-6 text-slate-400">{subtitle}</p>}
    </div>
  );
}

/* ---------- Badges ---------- */

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: "neutral" | "brand" | "mint" | "gold" | "danger" | "violet";
  className?: string;
  children: ReactNode;
}) {
  const tones = {
    neutral: "bg-ink-800 text-slate-300 border-ink-700",
    brand: "bg-brand-500/15 text-brand-300 border-brand-500/30",
    mint: "bg-mint/10 text-mint border-mint/30",
    gold: "bg-gold/10 text-gold border-gold/30",
    danger: "bg-danger/10 text-danger border-danger/30",
    violet: "bg-accent-500/15 text-accent-400 border-accent-500/30",
  } as const;
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function GradeBadge({
  grade,
  size = "md",
}: {
  grade: number;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = {
    sm: "h-9 w-9 text-sm rounded-lg",
    md: "h-12 w-12 text-lg rounded-xl",
    lg: "h-20 w-20 text-3xl rounded-2xl",
  } as const;
  return (
    <div
      className={cx(
        "flex flex-col items-center justify-center border border-ink-700 bg-ink-900 font-extrabold",
        sizes[size],
        gradeColor(grade)
      )}
      title={`${grade} · ${gradeLabel(grade)}`}
    >
      {grade}
    </div>
  );
}

/* ---------- Forms ---------- */

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cx(
        "w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-brand-500 focus:outline-none",
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cx(
        "w-full appearance-none rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-slate-100 focus:border-brand-500 focus:outline-none",
        className
      )}
      {...props}
    />
  );
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange?: (v: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange?.(!checked)}
      className={cx(
        "relative h-6 w-11 shrink-0 rounded-full border transition-colors",
        checked ? "border-brand-400 bg-brand-500" : "border-ink-700 bg-ink-800"
      )}
    >
      <span
        className={cx(
          "absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white transition-all",
          checked ? "left-[22px]" : "left-0.5"
        )}
        style={{ height: 18, width: 18 }}
      />
    </button>
  );
}

/* ---------- Data display ---------- */

export function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: ReactNode;
  tone?: "mint" | "danger";
}) {
  return (
    <Card className="p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-2xl font-extrabold text-white">{value}</p>
      {sub && (
        <p
          className={cx(
            "mt-1 text-xs font-medium",
            tone === "mint" && "text-mint",
            tone === "danger" && "text-danger",
            !tone && "text-slate-400"
          )}
        >
          {sub}
        </p>
      )}
    </Card>
  );
}

export function ProgressBar({
  value,
  max = 100,
  tone = "brand",
}: {
  value: number;
  max?: number;
  tone?: "brand" | "mint" | "gold";
}) {
  const tones = { brand: "bg-brand-500", mint: "bg-mint", gold: "bg-gold" } as const;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-ink-800">
      <div
        className={cx("h-full rounded-full", tones[tone])}
        style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
      />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-3 text-slate-500">{icon}</div>}
      <h3 className="text-sm font-bold text-white">{title}</h3>
      {body && <p className="mt-1 max-w-sm text-xs text-slate-400">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

/* ---------- Card artwork ---------- */

import { CardImage } from "@/components/CardImage";

export function CardArt({
  hue,
  name,
  setName,
  imageUrl,
  className,
}: {
  hue: number;
  name: string;
  setName: string;
  imageUrl?: string;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "relative flex aspect-[3/4] w-full flex-col justify-between overflow-hidden rounded-lg border border-white/10 p-2.5",
        className
      )}
      style={{
        background: `linear-gradient(160deg, hsl(${hue} 45% 22%) 0%, hsl(${(hue + 40) % 360} 55% 12%) 100%)`,
      }}
    >
      <div
        className="absolute inset-0 opacity-30"
        style={{
          background: `radial-gradient(80% 60% at 50% 35%, hsl(${hue} 80% 55% / 0.5) 0%, transparent 70%)`,
        }}
      />
      {/* Labels sit under the image: visible whenever the artwork is
          missing or fails to load, covered when it renders. */}
      <div className="relative rounded bg-black/30 px-1.5 py-1 text-[10px] font-bold leading-tight text-white/90">
        {name}
      </div>
      <div className="relative rounded bg-black/30 px-1.5 py-0.5 text-[9px] font-medium text-white/60">
        {setName}
      </div>
      {imageUrl && <CardImage src={imageUrl} alt={`${name} — ${setName}`} />}
    </div>
  );
}
