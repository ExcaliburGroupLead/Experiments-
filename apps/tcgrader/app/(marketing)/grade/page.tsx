import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  ChevronDown,
  Coins,
  Cpu,
  Crosshair,
  FileText,
  Gauge,
  Gift,
  QrCode,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import {
  FAQS,
  GAMES,
  GRADE_STEPS,
  PRICING_TIERS,
  SITE_STATS,
} from "@/lib/data";
import {
  Badge,
  ButtonLink,
  Card,
  ProgressBar,
  SectionHeading,
} from "@/components/ui";
import GradeDemo from "./GradeDemo";
import { Scanner } from "@/components/Scanner";

export const metadata: Metadata = {
  title: "AI Card Grading - Grade Any Trading Card Instantly",
  description:
    "Upload front and back photos of any trading card and get an AI grade on the standard 1-10 scale in about 30 seconds — with sub-grades, PSA probability estimates and live market value.",
};

const STEP_ICONS = [Camera, Cpu, Gauge] as const;

const REPORT_FEATURES = [
  {
    icon: Gauge,
    title: "Overall grade, 1–10",
    body: "The same scale the hobby already speaks — half grades included — so you know exactly where your card stands.",
  },
  {
    icon: Crosshair,
    title: "Four sub-grades",
    body: "Centering, corners, edges and surface each scored individually, so you can see precisely what is holding a card back.",
  },
  {
    icon: Target,
    title: "PSA probability estimate",
    body: "The odds your card comes back a PSA 10, 9 or 8 — estimated from thousands of professionally graded comparables.",
  },
  {
    icon: TrendingUp,
    title: "Live market value",
    body: "A GBP valuation at the assigned grade, with 30-day movement, drawn from recent comparable sales.",
  },
  {
    icon: QrCode,
    title: "Shareable cert page",
    body: "Every grade gets a permanent certificate page with a QR code, so buyers can verify the report in one scan.",
  },
  {
    icon: FileText,
    title: "PDF certificate export",
    body: "Export any report as a PDF showing both card sides, all sub-grades and the full condition breakdown.",
  },
] as const;

export default function GradeHubPage() {
  const collector = PRICING_TIERS.find((t) => t.id === "collector");
  const faqs = FAQS.slice(0, 5);

  return (
    <div>
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden bg-hero-glow">
        <div className="mx-auto max-w-7xl px-4 pb-14 pt-16 sm:px-6 sm:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <Badge tone="brand" className="mb-5">
              <Zap size={11} /> AI grading · results in ~
              {SITE_STATS.gradeTimeSeconds} seconds
            </Badge>
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              Grade any trading card{" "}
              <span className="bg-brand-gradient bg-clip-text text-transparent">
                instantly
              </span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-400">
              Photograph the front and back of your card and our computer-vision
              models analyse centering, corners, edges and surface — returning a
              grade on the standard 1–10 scale in about{" "}
              {SITE_STATS.gradeTimeSeconds} seconds. Know what a card is really
              worth before you buy, sell or submit it professionally.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <ButtonLink href="#demo" variant="gradient" size="lg">
                <Camera size={16} /> Try the live demo
              </ButtonLink>
              <ButtonLink href="/sign-up" variant="secondary" size="lg">
                Claim your free credit
              </ButtonLink>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              1 free credit on signup · no payment details needed · credits from
              £0.99
            </p>
          </div>

          {/* Stat strip */}
          <div className="mx-auto mt-12 grid max-w-4xl grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              {
                icon: BadgeCheck,
                value: SITE_STATS.cardsGraded,
                label: "cards graded",
              },
              {
                icon: Timer,
                value: `~${SITE_STATS.gradeTimeSeconds}s`,
                label: "per grade",
              },
              {
                icon: Target,
                value: `>${SITE_STATS.psaWithinOnePoint}`,
                label: "within 1 point of PSA",
              },
              {
                icon: Users,
                value: SITE_STATS.dailyCollectors,
                label: "collectors browse daily",
              },
            ].map((s) => (
              <Card key={s.label} className="flex items-center gap-3 p-4">
                <s.icon size={20} className="shrink-0 text-brand-400" />
                <div>
                  <p className="text-lg font-extrabold text-white">{s.value}</p>
                  <p className="text-[11px] text-slate-500">{s.label}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Interactive demo ---------- */}
      <section id="demo" className="scroll-mt-20">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <SectionHeading
            center
            eyebrow="Try it now"
            title="See a grade before you sign up"
            subtitle="Pick a sample card — or simulate an upload — and watch the AI work through the same analysis it runs on real submissions."
          />
          <div className="mx-auto mt-8 max-w-4xl">
            <GradeDemo />
          </div>
        </div>
      </section>

      {/* ---------- Real AI scanner ---------- */}
      <section id="scanner" className="scroll-mt-20 border-y border-ink-700/40 bg-ink-900/30">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <SectionHeading
            center
            eyebrow="The real thing"
            title="Scan your own card"
            subtitle="Upload real photos of your card and the AI vision engine grades it — centering, corners, edges and surface — then estimates PSA probabilities and market value. Sign in to use your grade credits."
          />
          <div className="mx-auto mt-8 max-w-5xl">
            <Scanner />
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <SectionHeading
            eyebrow="How it works"
            title="From phone photo to full report in three steps"
            subtitle="No special rig, no posting cards away, no weeks of waiting."
          />
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {GRADE_STEPS.map((step, i) => {
              const Icon = STEP_ICONS[i] ?? Camera;
              return (
                <Card key={step.title} className="relative p-6">
                  <span className="absolute right-5 top-4 text-4xl font-extrabold text-ink-800">
                    {i + 1}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                    <Icon size={20} className="text-brand-400" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    {step.body}
                  </p>
                </Card>
              );
            })}
          </div>
          <div className="mt-6">
            <Link
              href="/how-it-works"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-300 hover:text-brand-400"
            >
              See the full grading process <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- What the report contains ---------- */}
      <section>
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <SectionHeading
            eyebrow="The report"
            title="What every AI grade includes"
            subtitle="More than a number — a complete condition report you can share, export and act on."
          />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {REPORT_FEATURES.map((f) => (
              <Card key={f.title} className="p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-500/15">
                  <f.icon size={20} className="text-accent-400" />
                </div>
                <h3 className="mt-4 text-sm font-bold text-white">{f.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">{f.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Accuracy ---------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <SectionHeading
                eyebrow="Accuracy"
                title="Trained on graded reality, not guesswork"
                subtitle={`Across ${SITE_STATS.cardsGraded} graded cards, our models are benchmarked continuously against professional grading outcomes. The result: grades that land within one point of PSA more than ${SITE_STATS.psaWithinOnePoint} of the time, and match exactly around ${SITE_STATS.psaExactMatch} of the time.`}
              />
              <ul className="mt-6 space-y-3 text-sm text-slate-300">
                {[
                  "Sub-millimetre centering measurement on both axes",
                  "Corner and edge wear detected beyond what the naked eye can see",
                  "Surface scan for print lines, scratches and whitening",
                  "Cross-referenced against thousands of graded comparables",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <ShieldCheck size={16} className="mt-0.5 shrink-0 text-mint" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <Card className="p-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-lg border border-ink-700/60 bg-ink-900 p-4">
                  <p className="text-2xl font-extrabold text-white">
                    {SITE_STATS.averageGrade}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    average grade across all submissions
                  </p>
                </div>
                <div className="rounded-lg border border-ink-700/60 bg-ink-900 p-4">
                  <p className="text-2xl font-extrabold text-gold">
                    {SITE_STATS.gemMintRate}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    of cards reach gem mint — grading keeps you honest
                  </p>
                </div>
              </div>
              <div className="mt-6 space-y-5">
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">
                      Within 1 point of PSA
                    </span>
                    <span className="font-extrabold text-white">
                      &gt;{SITE_STATS.psaWithinOnePoint}
                    </span>
                  </div>
                  <ProgressBar value={90} tone="mint" />
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">
                      Exact PSA match
                    </span>
                    <span className="font-extrabold text-white">
                      ~{SITE_STATS.psaExactMatch}
                    </span>
                  </div>
                  <ProgressBar value={70} tone="brand" />
                </div>
              </div>
              <p className="mt-5 text-[11px] leading-4 text-slate-500">
                An AI grade is a pre-grade, not a replacement for professional
                slabbing — use it to decide which cards are worth the cost and
                the wait of a PSA or BGS submission.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* ---------- Supported games ---------- */}
      <section>
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <SectionHeading
            eyebrow="Supported games"
            title="Six games. One grading standard."
            subtitle="Models tuned per game for print quality, foiling and centering norms — with more games added regularly."
          />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {GAMES.map((g) => (
              <Link key={g.slug} href={`/grade/${g.slug}`} className="group block">
                <Card className="flex h-full flex-col p-6 transition-colors group-hover:border-brand-500/50">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{g.emoji}</span>
                    <h3 className="text-base font-bold text-white">{g.name}</h3>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-400">
                    {g.blurb}
                  </p>
                  <span className="mt-auto flex items-center gap-1.5 pt-4 text-xs font-semibold text-brand-300 group-hover:text-brand-400">
                    Grade {g.short} cards <ArrowRight size={13} />
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Credits ---------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <SectionHeading
            eyebrow="Credits"
            title="One credit, one grade — start free"
            subtitle="No lock-in. Grade a single card or a whole binder, whichever way suits your collection."
          />
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <Card className="p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-mint/10">
                <Gift size={20} className="text-mint" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-white">
                Your first grade is free
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                Every new account gets 1 free credit — grade your first card
                without entering payment details.
              </p>
            </Card>
            <Card className="p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gold/10">
                <Coins size={20} className="text-gold" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-white">Pay as you go</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                Top up credits from £0.99 each whenever you need them. Credits
                never expire — grade at your own pace.
              </p>
            </Card>
            <Card className="border-brand-500/40 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                <Sparkles size={20} className="text-brand-400" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-white">
                Subscribe &amp; save
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {collector
                  ? `${collector.name} gives you ${collector.gradesPerMonth} grades a month from ${collector.monthly}, plus a reduced marketplace fee.`
                  : "Monthly plans bundle grades with reduced marketplace fees."}
              </p>
              <Link
                href="/pricing"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-300 hover:text-brand-400"
              >
                Compare plans <ArrowRight size={13} />
              </Link>
            </Card>
          </div>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section>
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
          <SectionHeading
            center
            eyebrow="FAQ"
            title="Grading, answered"
            subtitle="The questions collectors ask before their first grade."
          />
          <div className="mt-8 space-y-3">
            {faqs.map((faq) => (
              <details
                key={faq.q}
                className="group rounded-xl border border-ink-700/60 bg-ink-850 px-5 py-4"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-white [&::-webkit-details-marker]:hidden">
                  {faq.q}
                  <ChevronDown
                    size={16}
                    className="shrink-0 text-slate-500 transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="mt-3 text-sm leading-6 text-slate-400">{faq.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-slate-500">
            More questions?{" "}
            <Link
              href="/help-centre"
              className="font-semibold text-brand-300 hover:text-brand-400"
            >
              Visit the Help Centre
            </Link>
          </p>
        </div>
      </section>

      {/* ---------- Final CTA ---------- */}
      <section className="pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Card className="relative overflow-hidden p-8 text-center sm:p-12">
            <div className="absolute inset-0 bg-hero-glow" />
            <div className="relative">
              <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
                Ready to grade your first card?
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-400">
                Join {SITE_STATS.dailyCollectors} collectors browsing daily. Your
                first credit is free and your first report is about{" "}
                {SITE_STATS.gradeTimeSeconds} seconds away.
              </p>
              <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <ButtonLink href="/sign-up" variant="gradient" size="lg">
                  <Zap size={16} /> Grade a card free
                </ButtonLink>
                <ButtonLink href="/pricing" variant="secondary" size="lg">
                  View pricing
                </ButtonLink>
              </div>
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
