"use client";

import { useMemo, useState } from "react";
import { Search as SearchIcon, SlidersHorizontal } from "lucide-react";
import { CARDS, GAMES, LISTINGS } from "@/lib/data";
import { GradedCardTile, ListingTile } from "@/components/CardTile";
import { Badge, EmptyState, Input, Select } from "@/components/ui";

type Tab = "all" | "graded" | "marketplace";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [game, setGame] = useState("all");
  const [minGrade, setMinGrade] = useState("0");

  const q = query.trim().toLowerCase();

  const gradedResults = useMemo(
    () =>
      CARDS.filter(
        (c) =>
          (game === "all" || c.game === game) &&
          c.grade >= Number(minGrade) &&
          (q === "" ||
            c.name.toLowerCase().includes(q) ||
            c.setName.toLowerCase().includes(q) ||
            c.certId.toLowerCase().includes(q))
      ),
    [q, game, minGrade]
  );

  const listingResults = useMemo(
    () =>
      LISTINGS.filter(
        (l) =>
          (game === "all" || l.card.game === game) &&
          l.card.grade >= Number(minGrade) &&
          (q === "" ||
            l.card.name.toLowerCase().includes(q) ||
            l.card.setName.toLowerCase().includes(q) ||
            l.seller.toLowerCase().includes(q))
      ),
    [q, game, minGrade]
  );

  const tabs: Array<{ id: Tab; label: string; count: number }> = [
    { id: "all", label: "All", count: gradedResults.length + listingResults.length },
    { id: "graded", label: "Graded cards", count: gradedResults.length },
    { id: "marketplace", label: "Marketplace", count: listingResults.length },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-extrabold text-white sm:text-3xl">Search</h1>
      <p className="mt-1 text-sm text-slate-400">
        Search graded cards, marketplace listings and collections.
      </p>

      <div className="mt-6 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <SearchIcon
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Card name, set, cert ID or seller…"
            className="pl-9"
            autoFocus
          />
        </div>
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={16} className="hidden text-slate-500 sm:block" />
          <Select value={game} onChange={(e) => setGame(e.target.value)} className="w-44">
            <option value="all">All games</option>
            {GAMES.map((g) => (
              <option key={g.slug} value={g.slug}>
                {g.name}
              </option>
            ))}
          </Select>
          <Select
            value={minGrade}
            onChange={(e) => setMinGrade(e.target.value)}
            className="w-40"
          >
            <option value="0">Any grade</option>
            <option value="7">Grade 7+</option>
            <option value="8">Grade 8+</option>
            <option value="9">Grade 9+</option>
            <option value="9.5">Gem Mint 9.5+</option>
          </Select>
        </div>
      </div>

      <div className="mt-6 flex gap-2 border-b border-ink-700/60">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors ${
              tab === t.id
                ? "border-brand-400 text-white"
                : "border-transparent text-slate-500 hover:text-slate-300"
            }`}
          >
            {t.label}
            <span className="ml-1.5 text-xs text-slate-500">{t.count}</span>
          </button>
        ))}
      </div>

      <div className="mt-8 space-y-10">
        {(tab === "all" || tab === "graded") && (
          <section>
            <div className="mb-4 flex items-center gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
                Graded cards
              </h2>
              <Badge tone="brand">{gradedResults.length}</Badge>
            </div>
            {gradedResults.length === 0 ? (
              <EmptyState
                title="No graded cards match"
                body="Try a different card name, set or cert ID."
              />
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                {gradedResults.slice(0, 10).map((card) => (
                  <GradedCardTile key={card.id} card={card} />
                ))}
              </div>
            )}
          </section>
        )}

        {(tab === "all" || tab === "marketplace") && (
          <section>
            <div className="mb-4 flex items-center gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
                Marketplace listings
              </h2>
              <Badge tone="violet">{listingResults.length}</Badge>
            </div>
            {listingResults.length === 0 ? (
              <EmptyState
                title="No listings match"
                body="Try widening your filters or searching another set."
              />
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                {listingResults.slice(0, 10).map((listing) => (
                  <ListingTile key={listing.id} listing={listing} />
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
