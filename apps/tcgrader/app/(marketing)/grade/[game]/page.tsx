import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Camera,
  Coins,
  Cpu,
  Crosshair,
  Frame,
  Gauge,
  Gift,
  Ruler,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  Users,
  Zap,
} from "lucide-react";
import type { Game } from "@/lib/types";
import {
  CARDS,
  GAMES,
  GRADE_STEPS,
  PRICING_TIERS,
  SITE_STATS,
  gameInfo,
} from "@/lib/data";
import { GradedCardTile } from "@/components/CardTile";
import {
  Badge,
  ButtonLink,
  Card,
  ProgressBar,
  SectionHeading,
} from "@/components/ui";

/* ---------- Per-game copy ---------- */

interface GameCopy {
  metaTitle: string;
  metaDescription: string;
  headlinePre: string;
  headlineHighlight: string;
  headlinePost: string;
  heroBlurb: string;
  subGradeNote: string;
  tuned: string[];
}

const GAME_COPY: Record<Game, GameCopy> = {
  pokemon: {
    metaTitle: "AI Pokemon Card Grading - Grade Pokemon Cards Free",
    metaDescription:
      "Grade Pokémon cards free with AI. Upload front and back photos and get a 1–10 grade with centering, corners, edges and surface sub-grades, PSA probability estimates and live market value in about 30 seconds.",
    headlinePre: "Grade your Pokémon pulls in",
    headlineHighlight: "~30 seconds",
    headlinePost: "",
    heroBlurb:
      "From Base Set holos to the latest Special Illustration Rares, our computer-vision models score centering, corners, edges and surface on every Pokémon card — and estimate the odds it comes back a PSA 10 — before you buy, sell or post it away for professional slabbing.",
    subGradeNote:
      "Pokémon grading adds print-quality checks on top of the four sub-grades: holo scratches, ink dots and the print lines that plague modern Special Illustration Rares are flagged in the surface report, and centering is judged against the norms of the card's era.",
    tuned: [
      "Print-line and holo-scratch detection tuned for modern Special Illustration Rares",
      "Centering norms per era — 1999 Base Set cuts are judged differently to Scarlet & Violet",
      "Holofoil swirl and bleed analysis on vintage holos",
      "Edge whitening picked up on blue backs before it is visible to the naked eye",
    ],
  },
  magic: {
    metaTitle: "AI Magic The Gathering Card Grading - MTG Grader",
    metaDescription:
      "Grade Magic: The Gathering cards with AI. From Alpha rarities to Modern staples — get a 1–10 grade, four sub-grades, PSA probability estimates and live market value in about 30 seconds. First grade free.",
    headlinePre: "MTG grading with",
    headlineHighlight: "computer-vision",
    headlinePost: "precision",
    heroBlurb:
      "Black borders punish the smallest whitening, and foils hide clouding the eye can miss. Our models grade Magic cards from Alpha to the latest sets in about 30 seconds — with four sub-grades, PSA probability estimates and a live GBP valuation.",
    subGradeNote:
      "Magic's black borders make whitening the grade-killer. Our edge and corner models are calibrated for dark borders, and the surface scan is tuned for foil clouding, curl and pack scratches on modern treatments.",
    tuned: [
      "Black-border whitening detection — the first thing professional graders punish",
      "Foil curl and clouding analysis on modern foils and etched treatments",
      "Era-aware centering, from Alpha's variable cuts to modern collation",
      "Surface scan tuned for pack scratches on dark card faces",
    ],
  },
  yugioh: {
    metaTitle: "AI Yu-Gi-Oh Card Grading - YuGiOh Grader",
    metaDescription:
      "Grade Yu-Gi-Oh! cards with AI. Vintage LOB holos to modern Secret Rares — get a 1–10 grade with sub-grades, PSA probability estimates and market value in about 30 seconds. First grade free.",
    headlinePre: "Grade Yu-Gi-Oh! cards",
    headlineHighlight: "instantly",
    headlinePost: "",
    heroBlurb:
      "Early Konami print runs are notorious for rough cuts and roller lines — and a 1st Edition holo lives or dies on them. Grade tournament staples and vintage chase cards alike with AI analysis tuned to Yu-Gi-Oh! print quality, era by era.",
    subGradeNote:
      "Yu-Gi-Oh! print quality varies dramatically by era. Early Konami holos are checked for roller lines and off-centre factory cuts, and foil-stamped Ultra and Secret Rares get an extra pass for print dots and stamping flaws.",
    tuned: [
      "Era-aware centering for early Konami print runs and their notorious cuts",
      "Roller-line and print-dot detection on Ultra and Secret Rare foils",
      "Edge chipping picked up on dark borders at pixel level",
      "Surface checks calibrated to 2002–2004 first-edition print quality",
    ],
  },
  sports: {
    metaTitle: "AI Sports Card Grading - Baseball, Basketball, Football",
    metaDescription:
      "Grade sports cards with AI — baseball, basketball, football and more. Rookies, refractors and vintage cardboard graded in about 30 seconds with sub-grades, PSA probability estimates and live market value.",
    headlinePre: "Grade sports cards in",
    headlineHighlight: "seconds",
    headlinePost: "— rookies to vintage",
    heroBlurb:
      "Baseball, basketball, football and beyond. Chrome surfaces show every micro-scratch and vintage cardboard has its own standards — our models grade both against the right norms, estimate PSA outcomes and value the card at its grade, all in about 30 seconds.",
    subGradeNote:
      "Chrome, refractor and prizm surfaces show every micro-scratch, so the surface model runs at higher sensitivity on modern sports cards — while vintage cardboard is judged against the centering and edge norms of its era, not today's.",
    tuned: [
      "Chrome and refractor surface analysis — every line and fingerprint shows",
      "Vintage cardboard judged against era-appropriate centering norms",
      "Corner-sharpness scoring calibrated on decades of graded rookies",
      "Print-snow and focus checks on vintage stock",
    ],
  },
  onepiece: {
    metaTitle: "AI One Piece Card Grading - Free OPCG Grader Online",
    metaDescription:
      "Grade One Piece cards free with AI. Leaders, alt arts and manga rares graded in about 30 seconds — with four sub-grades, PSA probability estimates and live market value for the fastest-growing TCG.",
    headlinePre: "Grade One Piece cards before the",
    headlineHighlight: "market moves",
    headlinePost: "",
    heroBlurb:
      "The fastest-growing TCG moves fast — manga rares can reprice in a weekend. Grade leaders, alt arts and manga rares in about 30 seconds, see the PSA probability, and buy or sell with a condition report instead of a guess.",
    subGradeNote:
      "One Piece manga rares and alt arts use intentional texturing that fools generic graders. Our models are trained to separate texture-by-design from genuine surface damage, and to catch print lines on leader foils.",
    tuned: [
      "Distinguishes intentional manga-rare texturing from genuine surface damage",
      "Alt-art and leader foils checked for print lines under simulated raking light",
      "Centering norms tuned to Bandai print runs, wave by wave",
      "Edge whitening detection on black-bordered leaders",
    ],
  },
  lorcana: {
    metaTitle: "AI Disney Lorcana Card Grading - Free Lorcana Grader Online",
    metaDescription:
      "Grade Disney Lorcana cards free with AI. Enchanted foils graded in about 30 seconds — with centering, corners, edges and surface sub-grades, PSA probability estimates and live market value.",
    headlinePre: "Lorcana grading tuned for",
    headlineHighlight: "Enchanted",
    headlinePost: "foils",
    heroBlurb:
      "Enchanted rares deserve more than a squint under a lamp. Our models are tuned to Lorcana foiling and print lines, grading centering, corners, edges and surface in about 30 seconds — so you know exactly what a chase card is worth before it changes hands.",
    subGradeNote:
      "Lorcana's Enchanted foils are notorious for print lines that only show under raking light. The surface model is tuned to Ravensburger foiling patterns, and centering is measured set by set, from The First Chapter onwards.",
    tuned: [
      "Print-line detection tuned for Enchanted foil treatments",
      "Foil clouding and curl analysis calibrated on Ravensburger print runs",
      "Centering measured set by set, from The First Chapter onwards",
      "Surface scan distinguishes foil pattern from genuine scratches",
    ],
  },
};

/* ---------- Shared section data ---------- */

const SUB_GRADES = [
  {
    icon: Crosshair,
    label: "Centering",
    body: "Border widths measured on both axes to sub-millimetre precision, front and back.",
  },
  {
    icon: Frame,
    label: "Corners",
    body: "Each corner inspected at pixel level for whitening, fraying and soft tips.",
  },
  {
    icon: Ruler,
    label: "Edges",
    body: "A full perimeter scan for chipping, whitening and rough factory cuts.",
  },
  {
    icon: ScanLine,
    label: "Surface",
    body: "Print lines, scratches, indentations and clouding detected across the whole face.",
  },
] as const;

const STEP_ICONS = [Camera, Cpu, Gauge] as const;

function isGame(slug: string): slug is Game {
  return GAMES.some((g) => g.slug === slug);
}

/* ---------- Static params & metadata ---------- */

export function generateStaticParams() {
  return GAMES.map((g) => ({ game: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ game: string }>;
}): Promise<Metadata> {
  const { game } = await params;
  if (!isGame(game)) {
    return { title: "AI Card Grading - Grade Any Trading Card Instantly" };
  }
  const copy = GAME_COPY[game];
  return {
    title: copy.metaTitle,
    description: copy.metaDescription,
  };
}

/* ---------- Page ---------- */

export default async function GameGradingPage({
  params,
}: {
  params: Promise<{ game: string }>;
}) {
  const { game: slug } = await params;
  if (!isGame(slug)) notFound();

  const info = gameInfo(slug);
  const copy = GAME_COPY[slug];
  const examples = CARDS.filter((c) => c.game === slug).slice(0, 10);
  const exampleSets = Array.from(new Set(examples.map((c) => c.setName)));
  const setsLine =
    exampleSets.length > 4
      ? `${exampleSets.slice(0, 4).join(", ")} and more`
      : exampleSets.join(", ");
  const otherGames = GAMES.filter((g) => g.slug !== slug);
  const explorer = PRICING_TIERS.find((t) => t.id === "explorer");
  const collector = PRICING_TIERS.find((t) => t.id === "collector");

  return (
    <div>
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden bg-hero-glow">
        <div className="mx-auto max-w-7xl px-4 pb-14 pt-10 sm:px-6 sm:pt-12">
          <Link
            href="/grade"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
          >
            <ArrowLeft size={14} /> All AI grading
          </Link>

          <div className="mx-auto mt-8 max-w-3xl text-center">
            <Badge tone="brand" className="mb-5">
              {info.emoji} {info.name} · results in ~
              {SITE_STATS.gradeTimeSeconds} seconds
            </Badge>
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              {copy.headlinePre}{" "}
              <span className="bg-brand-gradient bg-clip-text text-transparent">
                {copy.headlineHighlight}
              </span>
              {copy.headlinePost && <> {copy.headlinePost}</>}
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-400">
              {copy.heroBlurb}
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <ButtonLink href="/sign-up" variant="gradient" size="lg">
                <Zap size={16} /> Grade a {info.short} card free
              </ButtonLink>
              <ButtonLink href="/grade#demo" variant="secondary" size="lg">
                <Camera size={16} /> Try the live demo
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

      {/* ---------- Example graded cards ---------- */}
      <section>
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading
              eyebrow="Recent grades"
              title={`${info.name} cards graded on TCGrader`}
              subtitle={
                setsLine
                  ? `Live examples from ${setsLine}. Every grade links to its full certificate report.`
                  : "Every grade links to its full certificate report."
              }
            />
            <Link
              href="/grades"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-300 hover:text-brand-400"
            >
              Browse the full gallery <ArrowRight size={15} />
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {examples.map((card) => (
              <GradedCardTile key={card.id} card={card} />
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Sub-grades explained ---------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <SectionHeading
            eyebrow="The four sub-grades"
            title={`How ${info.name} cards are scored`}
            subtitle="Every grade breaks down into four independently scored sub-grades — the same criteria professional graders use, measured at a level of detail the naked eye can miss."
          />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SUB_GRADES.map((sg) => (
              <Card key={sg.label} className="p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                  <sg.icon size={20} className="text-brand-400" />
                </div>
                <h3 className="mt-4 text-sm font-bold text-white">{sg.label}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">{sg.body}</p>
              </Card>
            ))}
          </div>
          <Card className="mt-4 border-accent-500/30 p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-500/15">
                <Sparkles size={20} className="text-accent-400" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  Tuned for {info.name}
                </h3>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
                  {copy.subGradeNote}
                </p>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section>
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <SectionHeading
            eyebrow="How it works"
            title={`From phone photo to ${info.short} grade in three steps`}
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

      {/* ---------- Accuracy ---------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <SectionHeading
                eyebrow="Accuracy"
                title={`A ${info.short} model benchmarked against the pros`}
                subtitle={`Across ${SITE_STATS.cardsGraded} graded cards, our models are benchmarked continuously against professional grading outcomes — landing within one point of PSA more than ${SITE_STATS.psaWithinOnePoint} of the time, and matching exactly around ${SITE_STATS.psaExactMatch} of the time.`}
              />
              <ul className="mt-6 space-y-3 text-sm text-slate-300">
                {copy.tuned.map((item) => (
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
                slabbing — use it to decide which {info.name} cards are worth
                the cost and the wait of a PSA or BGS submission.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* ---------- Pricing teaser ---------- */}
      <section>
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <SectionHeading
            eyebrow="Pricing"
            title="Start free, scale when the binder does"
            subtitle={`One credit grades one ${info.short} card. Your first is on us.`}
          />
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <Card className="p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-mint/10">
                <Gift size={20} className="text-mint" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-white">
                {explorer ? `${explorer.name} — ${explorer.monthly}` : "Free to start"}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                1 free AI grade credit on signup — grade your first {info.short}{" "}
                card without entering payment details.
              </p>
            </Card>
            <Card className="p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gold/10">
                <Coins size={20} className="text-gold" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-white">Pay as you go</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                Top up credits from £0.99 each whenever a new box lands. Credits
                never expire — grade at your own pace.
              </p>
            </Card>
            <Card className="border-brand-500/40 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15">
                <Sparkles size={20} className="text-brand-400" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-white">
                {collector
                  ? `${collector.name} — ${collector.monthly}/month`
                  : "Subscribe & save"}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {collector
                  ? `${collector.gradesPerMonth} AI grades a month plus a reduced marketplace fee — for collectors who grade every pull.`
                  : "Monthly plans bundle grades with reduced marketplace fees."}
              </p>
              <Link
                href="/pricing"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-300 hover:text-brand-400"
              >
                Compare all plans <ArrowRight size={13} />
              </Link>
            </Card>
          </div>
        </div>
      </section>

      {/* ---------- Other games ---------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <SectionHeading
            eyebrow="More games"
            title="One grading standard across six games"
            subtitle="The same 1–10 scale and four sub-grades, with models tuned per game — with more games added regularly."
          />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {otherGames.map((g) => (
              <Link key={g.slug} href={`/grade/${g.slug}`} className="group block">
                <Card className="flex h-full flex-col p-5 transition-colors group-hover:border-brand-500/50">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">{g.emoji}</span>
                    <h3 className="text-sm font-bold text-white">{g.short}</h3>
                  </div>
                  <p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-400">
                    {g.blurb}
                  </p>
                  <span className="mt-auto flex items-center gap-1.5 pt-3 text-xs font-semibold text-brand-300 group-hover:text-brand-400">
                    Grade {g.short} <ArrowRight size={13} />
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Final CTA ---------- */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Card className="relative overflow-hidden p-8 text-center sm:p-12">
            <div className="absolute inset-0 bg-hero-glow" />
            <div className="relative">
              <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
                Grade your first {info.name} card free
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-400">
                Join {SITE_STATS.dailyCollectors} collectors browsing daily.
                Your first credit is free and your report is about{" "}
                {SITE_STATS.gradeTimeSeconds} seconds away.
              </p>
              <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <ButtonLink href="/sign-up" variant="gradient" size="lg">
                  <Zap size={16} /> Claim your free credit
                </ButtonLink>
                <ButtonLink href="/grade#demo" variant="secondary" size="lg">
                  <Camera size={16} /> Try the live demo
                </ButtonLink>
              </div>
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
