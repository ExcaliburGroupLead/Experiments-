# TCGrader clone — design contract

Unofficial rebuild of tcgrader.com for development/experimentation. All code and
copy are original; the structure mirrors the public site's page map.

## Stack

Next.js 15 App Router · React 19 · Tailwind (tokens in `tailwind.config.js` +
`app/globals.css`) · lucide-react icons. No other deps. Static mock data only —
no network calls, no Supabase.

## Theme

Dark only. Deep navy surfaces (`ink-950` page, `ink-900` raised, `ink-850`
cards, `ink-800` hover, `ink-700` borders). Brand ramp electric blue
(`brand-400/500/600`), violet accent (`accent-400/500`), `mint` for
gains/success, `gold` for gem-mint/premium, `danger` for losses. Text:
white headings, `slate-200` body on dark, `slate-400/500` secondary.

Utility classes available: `bg-hero-glow`, `bg-brand-gradient`, `shadow-card`,
`shadow-glow`, `animate-fade-up`, `animate-scanline`.

## Shared modules (always reuse, never re-implement)

- `@/lib/types` — all interfaces (GradedCard, Listing, Alert, …).
- `@/lib/data` — GAMES, CARDS, MY_CARDS, LISTINGS, ALERTS, ALERT_EVENTS,
  portfolioHistory(days), COLLECTION_CATEGORIES, MASTER_SETS, PRICING_TIERS,
  HELP_ARTICLES, FAQS, GRADE_STEPS, gameInfo(slug).
- `@/lib/format` — gbp(), pct(), shortDate(), relativeTime(), gradeLabel(),
  gradeColor().
- `@/components/ui` — Button, ButtonLink, Card, SectionHeading, Badge,
  GradeBadge, Input, Select, Switch, Stat, ProgressBar, EmptyState, CardArt.
- `@/components/charts` — AreaChart, Sparkline, SubGradeRing.
- `@/components/CardTile` — GradedCardTile, ListingTile.
- `@/components/site/*` — SiteHeader, SiteFooter, Logo (marketing layout
  already applies header/footer via `app/(marketing)/layout.tsx`).
- `@/components/dashboard/DashboardShell` — sidebar + topbar wrapper; every
  dashboard page renders `<DashboardShell title=… subtitle=…>…</DashboardShell>`.

## Route map

Marketing (inside `app/(marketing)/`): `/` home, `/grade`, `/grade/[game]`
(pokemon, magic, yugioh, sports, onepiece, lorcana), `/how-it-works`,
`/pricing`, `/marketplace`, `/search`, `/grades`, `/grades/[certId]` (cert
report), `/sell-trading-cards`, `/help-centre`, `/contact`, `/blog`,
`/login`, `/sign-up`.

Dashboard (inside `app/dashboard/`): overview `page.tsx`, `collection/`,
`alerts/`, `listings/`, `analytics/`, `settings/`.

## Conventions

- Server components by default; add `"use client"` only for interactivity
  (filters, toggles, simulated flows).
- Page width: `mx-auto max-w-7xl px-4 sm:px-6` for marketing sections;
  dashboard main already padded by the shell.
- Every page exports `metadata` (server pages) with a title matching the real
  site's pattern, e.g. `AI Card Grading - Grade Any Trading Card Instantly`.
- Currency is GBP via `gbp()`. Dates via `shortDate()`/`relativeTime()`.
- Interactivity is simulated client-side (useState); "auth" is fake — login
  just links to /dashboard.
- Strict TS (`noUncheckedIndexedAccess`): guard array indexing.
