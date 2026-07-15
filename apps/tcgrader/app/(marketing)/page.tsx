import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  Check,
  ChevronDown,
  CreditCard,
  Crosshair,
  Crown,
  Cpu,
  FileText,
  Flame,
  Globe,
  Layers,
  LineChart,
  Mail,
  Ruler,
  Scan,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Timer,
  Trophy,
  Zap,
} from "lucide-react";
import type { GradedCard, Listing } from "@/lib/types";
import {
  CARDS,
  FAQS,
  GAMES,
  GRADE_STEPS,
  LISTINGS,
  MASTER_SETS,
  PRICING_TIERS,
  SITE_STATS,
  portfolioHistory,
} from "@/lib/data";
import { gbp, gradeLabel } from "@/lib/format";
import {
  Badge,
  ButtonLink,
  Card,
  CardArt,
  GradeBadge,
  ProgressBar,
  SectionHeading,
  Stat,
} from "@/components/ui";
import { AreaChart, SubGradeRing } from "@/components/charts";
import { ListingTile } from "@/components/CardTile";

export const metadata: Metadata = {
  title: "Pokémon AI Card Grading & Marketplace",
  description:
    "Grade Pokémon cards free with AI. PSA-style grades in around 30 seconds — no shipping, no waiting, no risk of damage. Then track, buy and sell graded cards.",
};

/* ------------------------------------------------------------------ */
/* Hero grading demo — a mock live grading result                      */
/* ------------------------------------------------------------------ */

function HeroGradeDemo({ card }: { card: GradedCard }) {
  const p10 = card.psaProbability[0];
  return (
    <div className="relative mx-auto w-full max-w-md">
      {/* soft glow behind the panel */}
      <div
        className="absolute -inset-6 rounded-3xl opacity-60 blur-2xl"
        style={{
          background:
            "radial-gradient(60% 60% at 50% 40%, rgb(var(--brand-500) / 0.35) 0%, rgb(var(--accent-500) / 0.15) 60%, transparent 100%)",
        }}
        aria-hidden
      />
      <Card className="relative p-5 shadow-glow">
        <div className="flex items-center justify-between">
          <Badge tone="brand">
            <Cpu size={12} /> AI grading — live
          </Badge>
          <span className="text-[11px] font-semibold text-slate-500">
            Cert {card.certId}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-[128px_1fr] gap-4">
          <div className="relative">
            <CardArt hue={card.imageHue} name={card.name} setName={card.setName} />
            {/* scanline sweep */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg">
              <div className="animate-scanline absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-transparent via-brand-400/40 to-transparent" />
            </div>
          </div>
          <div className="flex flex-col justify-between py-0.5">
            <div>
              <p className="text-sm font-extrabold leading-tight text-white">
                {card.name}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {card.setName} · {card.cardNumber} · {card.year}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <GradeBadge grade={card.grade} size="md" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {gradeLabel(card.grade)}
                </p>
                <p className="text-[11px] text-slate-500">Graded in ~30 seconds</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-4 gap-2 rounded-xl border border-ink-700/60 bg-ink-900 p-3">
          <SubGradeRing label="Centering" value={card.subGrades.centering} />
          <SubGradeRing label="Corners" value={card.subGrades.corners} />
          <SubGradeRing label="Edges" value={card.subGrades.edges} />
          <SubGradeRing label="Surface" value={card.subGrades.surface} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          {p10 && (
            <div className="rounded-lg border border-ink-700/60 bg-ink-900 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                PSA 10 probability
              </p>
              <p className="mt-1 text-lg font-extrabold text-white">
                {p10.probability}%
              </p>
              <div className="mt-1.5">
                <ProgressBar value={p10.probability} tone="gold" />
              </div>
            </div>
          )}
          <div className="rounded-lg border border-ink-700/60 bg-ink-900 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Est. market value
            </p>
            <p className="mt-1 text-lg font-extrabold text-mint">
              {gbp(card.marketValue)}
            </p>
            <p className="mt-1.5 text-[10px] text-slate-500">Live comparable sales</p>
          </div>
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

const SUB_GRADE_EXPLAINERS = [
  {
    icon: Crosshair,
    name: "Centering",
    body: "Border ratios measured front and back to a fraction of a millimetre — the sub-grade collectors argue about most.",
  },
  {
    icon: Scan,
    name: "Corners",
    body: "All four corners inspected at high magnification for whitening, dings and soft tips invisible to the naked eye.",
  },
  {
    icon: Ruler,
    name: "Edges",
    body: "Edge-by-edge scan for chipping, silvering and print roughness along every side of the card.",
  },
  {
    icon: Sparkles,
    name: "Surface",
    body: "Scratches, print lines, holo wear and indentations detected across the entire front and back surface.",
  },
] as const;

const COMMUNITY_FEATURES = [
  {
    icon: Trophy,
    name: "Leaderboards",
    body: "Climb weekly grading and authentication leaderboards against collectors worldwide.",
  },
  {
    icon: Flame,
    name: "Daily streaks",
    body: "Grade or check in daily to build streaks and earn bonus reward points.",
  },
  {
    icon: Crown,
    name: "Champion status",
    body: "Top contributors earn Champion status — with badges the whole community can see.",
  },
  {
    icon: ThumbsUp,
    name: "Authentication voting",
    body: "Vote on card authenticity alongside the AI and earn points when the community agrees.",
  },
] as const;

export default function HomePage() {
  const heroCard = CARDS.find((c) => c.name === "Charizard");
  const teaserListings = [LISTINGS[1], LISTINGS[7], LISTINGS[16], LISTINGS[12]].filter(
    (l): l is Listing => l !== undefined
  );
  const chartPoints = portfolioHistory(90);
  const featuredSet = MASTER_SETS[0];

  return (
    <div>
      {/* 1 — Hero ------------------------------------------------------ */}
      <section className="relative overflow-hidden bg-hero-glow">
        <div className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="animate-fade-up">
              <Badge tone="brand" className="mb-5">
                <Zap size={12} /> The #1 AI card grading app
              </Badge>
              <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">
                Grade your Pokémon cards{" "}
                <span className="bg-brand-gradient bg-clip-text text-transparent">
                  free with AI
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-slate-400 sm:text-lg">
                PSA-style grades in seconds — no shipping, no waiting, no risk of
                damage. Snap two photos and get a 1–10 grade with four sub-grades,
                PSA probability estimates and live market value.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <ButtonLink href="/sign-up" variant="gradient" size="lg">
                  <Camera size={18} /> Grade a card free
                </ButtonLink>
                <ButtonLink href="/marketplace" variant="secondary" size="lg">
                  Browse marketplace <ArrowRight size={16} />
                </ButtonLink>
              </div>
              <p className="mt-4 text-xs text-slate-500">
                1 free credit on signup · no payment details needed · credits from
                £0.99
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-2">
                {GAMES.map((g) => (
                  <Badge key={g.slug} tone="neutral">
                    {g.emoji} {g.short}
                  </Badge>
                ))}
              </div>
            </div>
            {heroCard && <HeroGradeDemo card={heroCard} />}
          </div>
        </div>
      </section>

      {/* 2 — Stats strip ----------------------------------------------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/50">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 py-10 sm:px-6 lg:grid-cols-4">
          <Stat
            label="Cards graded"
            value={SITE_STATS.cardsGraded}
            sub="and counting, across six games"
          />
          <Stat
            label="Average grade"
            value={SITE_STATS.averageGrade}
            sub={`only ${SITE_STATS.gemMintRate} reach gem mint`}
          />
          <Stat
            label="Collectors daily"
            value={SITE_STATS.dailyCollectors}
            sub="browsing grades & listings"
            tone="mint"
          />
          <Stat
            label="Time to grade"
            value={`~${SITE_STATS.gradeTimeSeconds}s`}
            sub="from photo to full report"
          />
        </div>
      </section>

      {/* 3 — Supported games ------------------------------------------- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
        <SectionHeading
          center
          eyebrow="Six games, one grader"
          title="Grade every card game you collect"
          subtitle="Purpose-tuned computer-vision models for each game's print quality, foiling and card stock."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GAMES.map((game) => (
            <Link key={game.slug} href={`/grade/${game.slug}`} className="group block">
              <Card className="flex h-full flex-col p-6 transition-colors group-hover:border-brand-500/50">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-ink-700 bg-ink-900 text-xl">
                    {game.emoji}
                  </span>
                  <h3 className="text-base font-bold text-white">{game.name}</h3>
                </div>
                <p className="mt-3 flex-1 text-sm leading-6 text-slate-400">
                  {game.blurb}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-brand-400 group-hover:text-brand-300">
                  Grade {game.short} free <ArrowRight size={13} />
                </span>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* 4 — How it works ---------------------------------------------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <SectionHeading
            center
            eyebrow="How it works"
            title="From phone photo to full grade in three steps"
            subtitle="No special rig, no lightbox — just your phone camera and about thirty seconds."
          />
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {GRADE_STEPS.map((step, i) => (
              <Card key={step.title} className="relative p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-gradient text-sm font-extrabold text-white">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-base font-bold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">{step.body}</p>
              </Card>
            ))}
          </div>
          <div className="mt-8 text-center">
            <ButtonLink href="/how-it-works" variant="secondary">
              See the full process <ArrowRight size={15} />
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* 5 — Accuracy ---------------------------------------------------- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid items-start gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="Accuracy you can act on"
              title="A PSA-style pre-check before you pay for slabbing"
              subtitle="Know which cards are worth the cost and the wait of professional grading — before you post anything to PSA, CGC or Beckett."
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <Card className="p-5">
                <p className="text-3xl font-extrabold text-white">
                  &gt;{SITE_STATS.psaWithinOnePoint}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-400">
                  of grades land within 1 point of PSA
                </p>
                <div className="mt-3">
                  <ProgressBar value={90} tone="mint" />
                </div>
              </Card>
              <Card className="p-5">
                <p className="text-3xl font-extrabold text-white">
                  ~{SITE_STATS.psaExactMatch}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-400">
                  match the eventual PSA grade exactly
                </p>
                <div className="mt-3">
                  <ProgressBar value={70} tone="brand" />
                </div>
              </Card>
            </div>
            <ul className="mt-8 space-y-3 text-sm text-slate-300">
              {[
                "Filter out the 8s before paying professional submission fees",
                "PSA 10 / 9 / 8 probability estimates on every report",
                "Buy and sell raw cards with far more confidence",
              ].map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <Check size={16} className="mt-0.5 shrink-0 text-mint" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {SUB_GRADE_EXPLAINERS.map((sub) => (
              <Card key={sub.name} className="p-5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300">
                  <sub.icon size={18} />
                </span>
                <h3 className="mt-3 text-sm font-bold text-white">{sub.name}</h3>
                <p className="mt-1.5 text-xs leading-5 text-slate-400">{sub.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 6 — Marketplace teaser ---------------------------------------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading
              eyebrow="Marketplace"
              title="Buy and sell graded cards, protected end to end"
              subtitle="Every AI-graded listing links straight to its full condition report — no more guessing from photos."
            />
            <ButtonLink href="/marketplace" variant="secondary">
              Browse all listings <ArrowRight size={15} />
            </ButtonLink>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {teaserListings.map((listing) => (
              <ListingTile key={listing.id} listing={listing} />
            ))}
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: "Escrow protection",
                body: "Funds are held until you confirm the card arrived exactly as described.",
              },
              {
                icon: CreditCard,
                title: "Payments by Stripe",
                body: "Card payments processed securely — sellers are paid out on delivery.",
              },
              {
                icon: Globe,
                title: "Global tracked shipping",
                body: "Buy and sell worldwide with tracked, insured delivery standards.",
              },
            ].map((t) => (
              <div
                key={t.title}
                className="flex items-start gap-3 rounded-xl border border-ink-700/60 bg-ink-900 p-4"
              >
                <t.icon size={18} className="mt-0.5 shrink-0 text-mint" />
                <div>
                  <p className="text-sm font-bold text-white">{t.title}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-400">{t.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7 — Portfolio / collection teaser ------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="Your collection, valued daily"
              title="A portfolio manager for your cards"
              subtitle="Every graded card joins your collection automatically — then we do the bookkeeping for you."
            />
            <ul className="mt-8 space-y-4">
              {[
                {
                  icon: LineChart,
                  title: "Portfolio chart, updated daily",
                  body: "Watch your collection's value move day by day, with profit and loss per game.",
                },
                {
                  icon: Layers,
                  title: "Master Set tracking",
                  body: "Pick a set and scanned cards match automatically — completion at a glance.",
                },
                {
                  icon: FileText,
                  title: "PDF certificates",
                  body: "Export a certificate for any card — both sides, all four sub-grades, full report.",
                },
                {
                  icon: Mail,
                  title: "Weekly updates",
                  body: "An optional Monday email with your week's profit or loss and biggest movers.",
                },
              ].map((f) => (
                <li key={f.title} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-500/15 text-accent-400">
                    <f.icon size={16} />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-white">{f.title}</p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-400">{f.body}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-8">
              <ButtonLink href="/dashboard" variant="primary">
                Open your dashboard <ArrowRight size={15} />
              </ButtonLink>
            </div>
          </div>
          <div>
            <Card className="p-6">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Portfolio value
                  </p>
                  <p className="mt-1 text-3xl font-extrabold text-white">{gbp(8942)}</p>
                </div>
                <Badge tone="mint">+2.1% this week</Badge>
              </div>
              <div className="mt-4">
                <AreaChart points={chartPoints} height={200} id="home-portfolio" />
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Last 90 days · updated daily from live comparable sales
              </p>
            </Card>
            {featuredSet && (
              <Card className="mt-4 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-white">
                      {featuredSet.name} Master Set
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {featuredSet.owned} of {featuredSet.total} cards collected
                    </p>
                  </div>
                  <span className="text-lg font-extrabold text-gold">
                    {Math.round((featuredSet.owned / featuredSet.total) * 100)}%
                  </span>
                </div>
                <div className="mt-3">
                  <ProgressBar
                    value={featuredSet.owned}
                    max={featuredSet.total}
                    tone="gold"
                  />
                </div>
              </Card>
            )}
          </div>
        </div>
      </section>

      {/* 8 — Community & gamification ----------------------------------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <SectionHeading
            center
            eyebrow="Community"
            title="Collecting is better with company"
            subtitle="Groups, points and a little friendly competition — built into every grade you run."
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {COMMUNITY_FEATURES.map((f) => (
              <Card key={f.name} className="p-6 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gold/10 text-gold">
                  <f.icon size={20} />
                </span>
                <h3 className="mt-4 text-sm font-bold text-white">{f.name}</h3>
                <p className="mt-2 text-xs leading-5 text-slate-400">{f.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 9 — Pricing teaser --------------------------------------------- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
        <SectionHeading
          center
          eyebrow="Pricing"
          title="Start free, upgrade when the pile grows"
          subtitle="Every plan includes the full four-part condition report. Cancel any time."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PRICING_TIERS.map((tier) => (
            <Link key={tier.id} href="/pricing" className="group block">
              <Card
                className={`flex h-full flex-col p-6 transition-colors group-hover:border-brand-500/50 ${
                  tier.highlighted ? "border-brand-500/60" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">{tier.name}</h3>
                  {tier.badge && (
                    <Badge tone={tier.highlighted ? "brand" : "violet"}>
                      {tier.badge}
                    </Badge>
                  )}
                </div>
                <p className="mt-3 text-2xl font-extrabold text-white">
                  {tier.monthly}
                  {tier.monthly !== "Free" && (
                    <span className="text-xs font-semibold text-slate-500">
                      {tier.annualOnly ? "/year" : "/month"}
                    </span>
                  )}
                </p>
                <p className="mt-2 flex-1 text-xs leading-5 text-slate-400">
                  {tier.tagline}
                </p>
                <ul className="mt-4 space-y-1.5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <Zap size={12} className="shrink-0 text-brand-400" />
                    {tier.id === "explorer"
                      ? "1 free credit on signup"
                      : `${tier.gradesPerMonth} AI grades a month`}
                  </li>
                  <li className="flex items-center gap-2">
                    <BadgeCheck size={12} className="shrink-0 text-brand-400" />
                    {tier.marketplaceFee}
                  </li>
                </ul>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-brand-400 group-hover:text-brand-300">
                  {tier.cta} <ArrowRight size={13} />
                </span>
              </Card>
            </Link>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-slate-500">
          Pay as you go instead? Credits start from £0.99 each — 1 credit, 1 grade.
        </p>
      </section>

      {/* 10 — FAQ -------------------------------------------------------- */}
      <section className="border-t border-ink-700/40 bg-ink-900/40">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-20">
          <SectionHeading
            center
            eyebrow="FAQ"
            title="Frequently asked questions"
            subtitle="Everything collectors ask before their first grade."
          />
          <div className="mt-10 space-y-3">
            {FAQS.map((faq) => (
              <details
                key={faq.q}
                className="group rounded-xl border border-ink-700/60 bg-ink-850 shadow-card"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-bold text-white [&::-webkit-details-marker]:hidden">
                  {faq.q}
                  <ChevronDown
                    size={16}
                    className="shrink-0 text-slate-500 transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="px-5 pb-5 text-sm leading-6 text-slate-400">{faq.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-8 text-center text-xs text-slate-500">
            More questions?{" "}
            <Link
              href="/help-centre"
              className="font-semibold text-brand-400 hover:text-brand-300"
            >
              Visit the help centre
            </Link>{" "}
            or{" "}
            <Link
              href="/contact"
              className="font-semibold text-brand-400 hover:text-brand-300"
            >
              contact us
            </Link>
            .
          </p>
        </div>
      </section>

      {/* 11 — Final CTA --------------------------------------------------- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="relative overflow-hidden rounded-2xl bg-brand-gradient px-6 py-14 text-center sm:px-12">
          <div
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              background:
                "radial-gradient(50% 80% at 50% 0%, rgb(255 255 255 / 0.35) 0%, transparent 70%)",
            }}
            aria-hidden
          />
          <div className="relative">
            <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Grade your first card free — in about 30 seconds
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-white/85">
              Join {SITE_STATS.dailyCollectors} collectors browsing daily. 1 free
              credit on signup, no shipping, no risk of damage — just your phone
              camera.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <ButtonLink
                href="/sign-up"
                size="lg"
                className="bg-white text-brand-700 shadow-none hover:bg-white/90"
              >
                <Timer size={18} /> Grade a card free
              </ButtonLink>
              <ButtonLink
                href="/marketplace"
                size="lg"
                className="border border-white/40 bg-transparent text-white shadow-none hover:bg-white/10"
              >
                Browse marketplace
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
