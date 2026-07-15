"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Gem,
  LayoutGrid,
  QrCode,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Timer,
} from "lucide-react";
import { CARDS, GAMES, SITE_STATS } from "@/lib/data";
import { gbp } from "@/lib/format";
import { GradedCardTile } from "@/components/CardTile";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Select,
} from "@/components/ui";

type SortKey = "recent" | "grade" | "value";

const GRADE_OPTIONS = [
  { value: "0", label: "Any grade" },
  { value: "7", label: "Grade 7+" },
  { value: "8", label: "Grade 8+" },
  { value: "9", label: "Grade 9+" },
  { value: "9.5", label: "Gem Mint 9.5+" },
  { value: "10", label: "Perfect 10 only" },
] as const;

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: "recent", label: "Recently graded" },
  { value: "grade", label: "Highest grade" },
  { value: "value", label: "Highest value" },
];

const HEADLINE_STATS = [
  {
    icon: ScanLine,
    label: "Cards graded",
    value: SITE_STATS.cardsGraded,
    sub: "by the community",
  },
  {
    icon: Award,
    label: "Average grade",
    value: SITE_STATS.averageGrade,
    sub: "across every submission",
  },
  {
    icon: Gem,
    label: "Gem mint rate",
    value: `Only ${SITE_STATS.gemMintRate}`,
    sub: "come back 9.5 or better",
  },
  {
    icon: Timer,
    label: "Grade time",
    value: `~${SITE_STATS.gradeTimeSeconds}s`,
    sub: "from photo to full report",
  },
] as const;

export default function GradesGalleryClient() {
  const [game, setGame] = useState("all");
  const [minGrade, setMinGrade] = useState("0");
  const [set, setSet] = useState("all");
  const [sort, setSort] = useState<SortKey>("recent");

  const setNames = useMemo(
    () =>
      Array.from(new Set(CARDS.map((c) => c.setName))).sort((a, b) =>
        a.localeCompare(b, "en-GB")
      ),
    []
  );

  const results = useMemo(() => {
    const threshold = Number(minGrade);
    const filtered = CARDS.filter(
      (c) =>
        (game === "all" || c.game === game) &&
        (set === "all" || c.setName === set) &&
        c.grade >= threshold
    );
    return filtered.slice().sort((a, b) => {
      if (sort === "grade") {
        return b.grade - a.grade || b.marketValue - a.marketValue;
      }
      if (sort === "value") {
        return b.marketValue - a.marketValue || b.grade - a.grade;
      }
      return (
        new Date(b.gradedAt).getTime() - new Date(a.gradedAt).getTime() ||
        b.grade - a.grade
      );
    });
  }, [game, minGrade, set, sort]);

  const combinedValue = useMemo(
    () => results.reduce((sum, c) => sum + c.marketValue, 0),
    [results]
  );

  const distribution = useMemo(() => {
    const bands = [
      { label: "Gem Mint 9.5–10", bar: "bg-gold", dot: "bg-gold", count: 0 },
      { label: "Mint 9", bar: "bg-mint", dot: "bg-mint", count: 0 },
      { label: "NM–Mint 8–8.5", bar: "bg-brand-400", dot: "bg-brand-400", count: 0 },
      { label: "Grade 7.5 & below", bar: "bg-slate-500", dot: "bg-slate-500", count: 0 },
    ];
    for (const c of results) {
      const band =
        c.grade >= 9.5
          ? bands[0]
          : c.grade >= 9
            ? bands[1]
            : c.grade >= 8
              ? bands[2]
              : bands[3];
      if (band) band.count += 1;
    }
    return bands;
  }, [results]);

  const filtersActive = game !== "all" || minGrade !== "0" || set !== "all";

  const resetFilters = () => {
    setGame("all");
    setMinGrade("0");
    setSet("all");
  };

  return (
    <div>
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden bg-hero-glow">
        <div className="mx-auto max-w-7xl px-4 pb-10 pt-14 sm:px-6">
          <div className="max-w-2xl">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-brand-400">
              Community gallery
            </p>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Graded Cards Gallery
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              Every card below was graded by our AI — four sub-grades, PSA
              probability estimates and a verifiable cert report for each one.
              Filter by game, grade or set, and tap any card to open its full
              condition report.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {HEADLINE_STATS.map((s) => (
              <Card key={s.label} className="p-5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <s.icon size={14} className="text-brand-400" />
                  {s.label}
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white">
                  {s.value}
                </p>
                <p className="mt-1 text-xs text-slate-400">{s.sub}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Filters + grid ---------- */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <Card className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 lg:pb-2.5">
              <SlidersHorizontal size={15} className="text-brand-400" />
              Filter the gallery
            </div>
            <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Game
                </span>
                <Select value={game} onChange={(e) => setGame(e.target.value)}>
                  <option value="all">All games</option>
                  {GAMES.map((g) => (
                    <option key={g.slug} value={g.slug}>
                      {g.name}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Grade
                </span>
                <Select
                  value={minGrade}
                  onChange={(e) => setMinGrade(e.target.value)}
                >
                  {GRADE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Set
                </span>
                <Select value={set} onChange={(e) => setSet(e.target.value)}>
                  <option value="all">All sets</option>
                  {setNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Sort by
                </span>
                <Select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                >
                  {SORT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </label>
            </div>
            {filtersActive && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="self-start lg:mb-1 lg:self-auto"
              >
                <RotateCcw size={13} /> Reset
              </Button>
            )}
          </div>
        </Card>

        {/* Result summary + grade spread */}
        <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <LayoutGrid size={15} className="text-slate-500" />
            <p className="text-sm font-semibold text-white">
              {results.length} graded {results.length === 1 ? "card" : "cards"}
            </p>
            <Badge tone="brand">of {CARDS.length} recent grades shown</Badge>
            {results.length > 0 && (
              <Badge tone="mint">
                {gbp(combinedValue, { compact: true })} combined value
              </Badge>
            )}
          </div>

          {results.length > 0 && (
            <div className="max-w-xl flex-1">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-ink-800">
                {distribution.map(
                  (band) =>
                    band.count > 0 && (
                      <div
                        key={band.label}
                        className={band.bar}
                        style={{
                          width: `${(band.count / results.length) * 100}%`,
                        }}
                        title={`${band.label}: ${band.count}`}
                      />
                    )
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {distribution.map((band) => (
                  <span
                    key={band.label}
                    className="flex items-center gap-1.5 text-[11px] text-slate-400"
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${band.dot}`}
                      aria-hidden
                    />
                    {band.label}
                    <span className="font-bold text-slate-300">
                      {band.count}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Grid / empty state */}
        <div className="mt-6">
          {results.length === 0 ? (
            <EmptyState
              icon={<ScanLine size={28} />}
              title="No graded cards match those filters"
              body="Nothing in the recent gallery fits that combination of game, grade and set. Widen a filter or reset and browse everything."
              action={
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  <RotateCcw size={13} /> Reset filters
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {results.map((card) => (
                <GradedCardTile key={card.id} card={card} />
              ))}
            </div>
          )}
        </div>

        {/* Trust strip */}
        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <ShieldCheck size={18} className="text-mint" />
            <h3 className="mt-3 text-sm font-bold text-white">
              {SITE_STATS.psaWithinOnePoint} within one point of PSA
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Our models are benchmarked against professionally graded
              comparables — {SITE_STATS.psaExactMatch} match the PSA grade
              exactly.
            </p>
          </Card>
          <Card className="p-5">
            <QrCode size={18} className="text-brand-400" />
            <h3 className="mt-3 text-sm font-bold text-white">
              Every grade is verifiable
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Each card carries a cert ID and QR code linking to its full
              report — sub-grades, PSA probabilities and market value included.
            </p>
          </Card>
          <Card className="p-5">
            <Sparkles size={18} className="text-gold" />
            <h3 className="mt-3 text-sm font-bold text-white">
              Six games and counting
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Pokémon, Magic, Yu-Gi-Oh!, sports cards, One Piece and Disney
              Lorcana — with more games added regularly.
            </p>
          </Card>
        </div>

        {/* CTA banner */}
        <div className="relative mt-12 overflow-hidden rounded-2xl border border-brand-500/30 bg-brand-gradient p-8 sm:p-10">
          <div
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              background:
                "radial-gradient(70% 80% at 80% 20%, rgba(255,255,255,0.5) 0%, transparent 70%)",
            }}
          />
          <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Think your pull belongs in this gallery?
              </h2>
              <p className="mt-2 text-sm leading-6 text-white/85">
                Snap both sides and get a 1–10 grade with four sub-grades, PSA
                probability estimates and live market value in about{" "}
                {SITE_STATS.gradeTimeSeconds} seconds. Your first grade is
                free.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <ButtonLink
                href="/grade"
                variant="secondary"
                size="lg"
                className="border-white/20 bg-white text-ink-950 hover:bg-slate-200"
              >
                <ScanLine size={16} /> Grade your card
              </ButtonLink>
              <ButtonLink
                href="/pricing"
                variant="ghost"
                size="lg"
                className="text-white hover:bg-white/10 hover:text-white"
              >
                See pricing
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
