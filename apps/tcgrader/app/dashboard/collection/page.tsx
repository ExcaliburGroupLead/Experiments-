"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  FileDown,
  Info,
  LayoutGrid,
  Plus,
  Rows3,
  Search as SearchIcon,
  SlidersHorizontal,
  Tag,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { GAMES, MY_CARDS, gameInfo } from "@/lib/data";
import { gbp, gradeLabel, pct, shortDate } from "@/lib/format";
import type { GradedCard } from "@/lib/types";
import { GradedCardTile } from "@/components/CardTile";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardArt,
  EmptyState,
  GradeBadge,
  Input,
  Select,
  Stat,
} from "@/components/ui";

/* ---------- Derived collection stats (static mock data, computed once) ---------- */

const TOTAL_CARDS = MY_CARDS.length;
const TOTAL_VALUE = MY_CARDS.reduce((sum, c) => sum + c.marketValue, 0);
const AVG_GRADE =
  TOTAL_CARDS > 0
    ? MY_CARDS.reduce((sum, c) => sum + c.grade, 0) / TOTAL_CARDS
    : 0;
const GEM_MINT_COUNT = MY_CARDS.filter((c) => c.grade >= 9.5).length;
const GAMES_IN_COLLECTION = new Set(MY_CARDS.map((c) => c.game)).size;
const DELTA_30D_GBP = MY_CARDS.reduce(
  (sum, c) => sum + (c.marketValue * c.valueChange30d) / 100,
  0
);
const DELTA_30D_PCT = TOTAL_VALUE > 0 ? (DELTA_30D_GBP / TOTAL_VALUE) * 100 : 0;

function psa10Probability(card: GradedCard): number | null {
  const p = card.psaProbability.find((entry) => entry.grade === 10);
  return p ? p.probability : null;
}

/* ---------- Custom categories (decorative chip row) ---------- */

const CATEGORY_CHIPS: Array<{ id: string; label: string; count: number }> = [
  { id: "all", label: "All", count: TOTAL_CARDS },
  {
    id: "pokemon",
    label: "Pokémon",
    count: MY_CARDS.filter((c) => c.game === "pokemon").length,
  },
  {
    id: "vintage",
    label: "Vintage",
    count: MY_CARDS.filter((c) => c.year < 2005).length,
  },
  {
    id: "slabs",
    label: "Slabs-to-be",
    count: MY_CARDS.filter((c) => (psa10Probability(c) ?? 0) >= 30).length,
  },
  {
    id: "binder",
    label: "Trade binder",
    count: MY_CARDS.filter((c) => c.grade <= 8).length,
  },
];

/* ---------- Sorting ---------- */

const SORT_OPTIONS = [
  { id: "recent", label: "Recently added" },
  { id: "grade", label: "Highest grade" },
  { id: "value", label: "Highest value" },
] as const;

type SortKey = (typeof SORT_OPTIONS)[number]["id"];
type ViewMode = "grid" | "table";

function sortCards(cards: GradedCard[], sort: SortKey): GradedCard[] {
  const sorted = [...cards];
  switch (sort) {
    case "grade":
      sorted.sort((a, b) => b.grade - a.grade || b.marketValue - a.marketValue);
      break;
    case "value":
      sorted.sort((a, b) => b.marketValue - a.marketValue);
      break;
    case "recent":
      sorted.sort(
        (a, b) =>
          new Date(b.gradedAt).getTime() - new Date(a.gradedAt).getTime()
      );
      break;
  }
  return sorted;
}

/* ---------- Table view ---------- */

function CollectionTable({ cards }: { cards: GradedCard[] }) {
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] text-left text-sm">
          <thead>
            <tr className="border-b border-ink-700/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3">Card</th>
              <th className="px-4 py-3">Grade</th>
              <th className="px-4 py-3">PSA 10</th>
              <th className="px-4 py-3">Value</th>
              <th className="px-4 py-3">30d</th>
              <th className="px-4 py-3">Graded</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {cards.map((card) => {
              const game = gameInfo(card.game);
              const p10 = psa10Probability(card);
              const up = card.valueChange30d >= 0;
              return (
                <tr
                  key={card.id}
                  className="border-b border-ink-800/60 transition-colors last:border-0 hover:bg-ink-800/40"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 shrink-0">
                        <CardArt
                          hue={card.imageHue}
                          name={card.name}
                          setName={card.setName}
                        />
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/grades/${card.certId}`}
                          className="block max-w-[220px] truncate text-sm font-bold text-white hover:text-brand-300"
                        >
                          {card.name}
                        </Link>
                        <p className="max-w-[220px] truncate text-xs text-slate-500">
                          {card.setName} · {card.cardNumber} · {game.short}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <GradeBadge grade={card.grade} size="sm" />
                      <span className="hidden text-xs text-slate-400 xl:block">
                        {gradeLabel(card.grade)}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {p10 !== null ? (
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-14 overflow-hidden rounded-full bg-ink-800">
                          <div
                            className="h-full rounded-full bg-brand-gradient"
                            style={{ width: `${p10}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-white">
                          {p10}%
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm font-bold text-white">
                    {gbp(card.marketValue)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        up ? "text-mint" : "text-danger"
                      }`}
                    >
                      {up ? (
                        <TrendingUp size={13} />
                      ) : (
                        <TrendingDown size={13} />
                      )}
                      {pct(card.valueChange30d)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {shortDate(card.gradedAt)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="ghost" size="sm">
                        <FileDown size={13} />
                        Export PDF
                      </Button>
                      <Button variant="secondary" size="sm">
                        <Tag size={13} />
                        List for sale
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/* ---------- Page ---------- */

export default function CollectionPage() {
  const [query, setQuery] = useState("");
  const [game, setGame] = useState("all");
  const [sort, setSort] = useState<SortKey>("recent");
  const [view, setView] = useState<ViewMode>("grid");
  const [category, setCategory] = useState("all");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = MY_CARDS.filter(
      (c) =>
        (game === "all" || c.game === game) &&
        (q === "" ||
          c.name.toLowerCase().includes(q) ||
          c.setName.toLowerCase().includes(q) ||
          c.certId.toLowerCase().includes(q) ||
          c.rarity.toLowerCase().includes(q))
    );
    return sortCards(filtered, sort);
  }, [query, game, sort]);

  const sortLabel =
    SORT_OPTIONS.find((s) => s.id === sort)?.label ?? "Recently added";
  const gains = DELTA_30D_GBP >= 0;

  return (
    <DashboardShell
      title="My Collection"
      subtitle={`${TOTAL_CARDS} graded cards across ${GAMES_IN_COLLECTION} games`}
      actions={
        <ButtonLink href="/grade" variant="gradient" size="sm">
          <Plus size={14} />
          Add cards
        </ButtonLink>
      }
    >
      <div className="space-y-6">
        {/* Header stats */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat
            label="Total cards"
            value={String(TOTAL_CARDS)}
            sub={`Across ${GAMES_IN_COLLECTION} games`}
          />
          <Stat
            label="Estimated value"
            value={gbp(TOTAL_VALUE)}
            sub={`${gains ? "+" : "−"}${gbp(Math.round(Math.abs(DELTA_30D_GBP)))} (${pct(DELTA_30D_PCT)}) · 30 days`}
            tone={gains ? "mint" : "danger"}
          />
          <Stat
            label="Average grade"
            value={AVG_GRADE.toFixed(1)}
            sub={gradeLabel(AVG_GRADE)}
          />
          <Stat
            label="Gem Mint cards"
            value={String(GEM_MINT_COUNT)}
            sub="Graded 9.5 or above"
          />
        </div>

        {/* PSA price snapshot note */}
        <div className="flex items-start gap-3 rounded-xl border border-brand-500/25 bg-brand-500/10 px-4 py-3">
          <Info size={16} className="mt-0.5 shrink-0 text-brand-300" />
          <p className="text-xs leading-5 text-slate-300">
            <span className="font-bold text-white">
              PSA market prices are saved with every card.
            </span>{" "}
            Each grade stores its comparable-sales snapshot at grading time, so
            your portfolio value stays accurate as the market moves. Open any
            card to see its full condition report and price history.
          </p>
        </div>

        {/* Custom categories */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORY_CHIPS.map((chip) => (
            <button
              key={chip.id}
              onClick={() => setCategory(chip.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                category === chip.id
                  ? "border-brand-400/60 bg-brand-500/15 text-brand-300"
                  : "border-ink-700 bg-ink-900 text-slate-400 hover:border-ink-700 hover:text-white"
              }`}
            >
              {chip.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  category === chip.id
                    ? "bg-brand-500/25 text-brand-200"
                    : "bg-ink-800 text-slate-500"
                }`}
              >
                {chip.count}
              </span>
            </button>
          ))}
          <button className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-ink-700 px-3.5 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:border-brand-500/50 hover:text-brand-300">
            <Plus size={12} />
            New category
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <SearchIcon
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your collection — name, set, cert ID or rarity…"
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal
              size={16}
              className="hidden shrink-0 text-slate-500 sm:block"
            />
            <Select
              value={game}
              onChange={(e) => setGame(e.target.value)}
              className="w-40"
              aria-label="Filter by game"
            >
              <option value="all">All games</option>
              {GAMES.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.name}
                </option>
              ))}
            </Select>
            <Select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="w-44"
              aria-label="Sort collection"
            >
              {SORT_OPTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
            <div className="flex shrink-0 items-center rounded-lg border border-ink-700 bg-ink-900 p-1">
              <button
                onClick={() => setView("grid")}
                aria-label="Grid view"
                aria-pressed={view === "grid"}
                className={`rounded-md p-1.5 transition-colors ${
                  view === "grid"
                    ? "bg-brand-500/20 text-brand-300"
                    : "text-slate-500 hover:text-white"
                }`}
              >
                <LayoutGrid size={15} />
              </button>
              <button
                onClick={() => setView("table")}
                aria-label="Table view"
                aria-pressed={view === "table"}
                className={`rounded-md p-1.5 transition-colors ${
                  view === "table"
                    ? "bg-brand-500/20 text-brand-300"
                    : "text-slate-500 hover:text-white"
                }`}
              >
                <Rows3 size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* Result count */}
        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-500">
            Showing{" "}
            <span className="font-bold text-slate-300">{results.length}</span>{" "}
            of {TOTAL_CARDS} cards · sorted by{" "}
            <span className="font-semibold text-slate-400">{sortLabel}</span>
          </p>
          {results.length > 0 && (
            <Badge tone="brand">
              {gbp(results.reduce((sum, c) => sum + c.marketValue, 0))} shown
            </Badge>
          )}
        </div>

        {/* Results */}
        {results.length === 0 ? (
          <EmptyState
            icon={<SearchIcon size={28} />}
            title="No cards match your search"
            body="Nothing in your collection matches those filters. Try another card name, set, cert ID — or clear the filters."
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setGame("all");
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : view === "grid" ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {results.map((card) => (
              <GradedCardTile key={card.id} card={card} />
            ))}
          </div>
        ) : (
          <CollectionTable cards={results} />
        )}

        {/* Footer CTA */}
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-ink-700/60 bg-ink-900 px-5 py-4 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-400">
            Every card in your collection can be exported as a PDF certificate
            — both sides, all four sub-grades and the full condition report.
          </p>
          <div className="flex shrink-0 gap-2">
            <ButtonLink href="/dashboard/listings" variant="secondary" size="sm">
              <Tag size={14} />
              Sell from collection
            </ButtonLink>
            <ButtonLink href="/grade" variant="primary" size="sm">
              <Plus size={14} />
              Grade another card
            </ButtonLink>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
