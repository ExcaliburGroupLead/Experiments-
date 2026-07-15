"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpDown,
  Banknote,
  CreditCard,
  Globe2,
  HandCoins,
  Lock,
  ScanLine,
  Search as SearchIcon,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  Store,
  Truck,
  Users,
} from "lucide-react";
import type { Game } from "@/lib/types";
import { LISTINGS, SITE_STATS } from "@/lib/data";
import { ListingTile } from "@/components/CardTile";
import {
  ButtonLink,
  Card,
  EmptyState,
  Input,
  SectionHeading,
  Select,
} from "@/components/ui";

/* ---------- Filter & sort definitions ---------- */

const CARD_TYPES: Array<{ value: string; label: string; game: Game | null }> = [
  { value: "all", label: "All Types", game: null },
  { value: "pokemon", label: "Pokemon", game: "pokemon" },
  { value: "sports", label: "Sports", game: "sports" },
  { value: "magic", label: "Magic: The Gathering", game: "magic" },
  { value: "yugioh", label: "Yu-Gi-Oh!", game: "yugioh" },
  { value: "onepiece", label: "One Piece", game: "onepiece" },
  { value: "lorcana", label: "Disney Lorcana", game: "lorcana" },
];

const SORT_OPTIONS = [
  { value: "recent", label: "Recently Listed" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "grade", label: "Highest Grade" },
] as const;

type SortValue = (typeof SORT_OPTIONS)[number]["value"];

/* ---------- Trust content ---------- */

const ESCROW_FLOW = [
  {
    icon: CreditCard,
    title: "Buyer pays",
    body: "Payment is captured by Stripe and held in escrow — the seller never touches it early.",
  },
  {
    icon: Truck,
    title: "Seller ships",
    body: "Tracked, protected shipping with packaging guidance for slabs and raw cards alike.",
  },
  {
    icon: SearchCheck,
    title: "Buyer inspects",
    body: "The buyer checks the card against its AI condition report the moment it arrives.",
  },
  {
    icon: Banknote,
    title: "Funds released",
    body: "Once the buyer confirms — or the inspection window closes — the seller is paid out.",
  },
];

const TRUST_FEATURES = [
  {
    icon: Lock,
    title: "Escrow payments",
    body: "Every order is processed by Stripe and held in escrow until the buyer confirms the card arrived as described. No wire transfers, no leaps of faith.",
  },
  {
    icon: Globe2,
    title: "Global shipping",
    body: "Buy and sell across borders with tracked international delivery — collectors trade here from London to Tokyo.",
  },
  {
    icon: ScanLine,
    title: "AI grade on every listing",
    body: "AI-graded listings link straight to a full condition report — centering, corners, edges and surface sub-grades — so you know exactly what you are bidding on.",
  },
  {
    icon: ShieldAlert,
    title: "Scam detection",
    body: "Computer-vision and pricing models screen for fake slabs, doctored photos and too-good-to-be-true prices before a listing ever goes live.",
  },
];

/* ---------- Page ---------- */

export default function MarketplaceBrowser() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawType = searchParams.get("cardType");
  const cardType = CARD_TYPES.some((t) => t.value === rawType)
    ? (rawType as string)
    : "all";

  const [sort, setSort] = useState<SortValue>("recent");
  const [query, setQuery] = useState("");

  function setCardType(value: string) {
    router.replace(
      value === "all" ? "/marketplace" : `/marketplace?cardType=${value}`,
      { scroll: false }
    );
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: LISTINGS.length };
    for (const l of LISTINGS) c[l.card.game] = (c[l.card.game] ?? 0) + 1;
    return c;
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = LISTINGS.filter(
      (l) =>
        (cardType === "all" || l.card.game === cardType) &&
        (q === "" ||
          l.card.name.toLowerCase().includes(q) ||
          l.card.setName.toLowerCase().includes(q) ||
          l.seller.toLowerCase().includes(q))
    );
    const sorted = [...filtered];
    switch (sort) {
      case "price-asc":
        sorted.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        sorted.sort((a, b) => b.price - a.price);
        break;
      case "grade":
        sorted.sort((a, b) => b.card.grade - a.card.grade || b.price - a.price);
        break;
      default:
        sorted.sort(
          (a, b) =>
            new Date(b.listedAt).getTime() - new Date(a.listedAt).getTime()
        );
    }
    return sorted;
  }, [cardType, sort, query]);

  const activeSortLabel =
    SORT_OPTIONS.find((o) => o.value === sort)?.label ?? "Recently Listed";
  const activeTypeLabel =
    CARD_TYPES.find((t) => t.value === cardType)?.label ?? "All Types";

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
            Trading Card Marketplace
          </h1>
          <p className="mt-1 max-w-xl text-sm text-slate-400">
            Buy and sell graded cards with an AI condition report attached to
            every graded listing — and escrow protection on every order.
          </p>
        </div>
        <div className="flex gap-2">
          <ButtonLink href="/sell-trading-cards" variant="secondary" size="sm">
            <Store size={14} /> Sell your cards
          </ButtonLink>
          <ButtonLink href="/grade" variant="primary" size="sm">
            <ScanLine size={14} /> Grade a card
          </ButtonLink>
        </div>
      </div>

      {/* Trust chips */}
      <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-semibold text-slate-300">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-ink-700 bg-ink-900 px-3 py-1.5">
          <Users size={12} className="text-brand-400" />
          {SITE_STATS.dailyCollectors} active collectors browse daily
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-ink-700 bg-ink-900 px-3 py-1.5">
          <ShieldCheck size={12} className="text-mint" />
          Escrow payments powered by Stripe
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-ink-700 bg-ink-900 px-3 py-1.5">
          <Globe2 size={12} className="text-brand-400" />
          Global shipping
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-ink-700 bg-ink-900 px-3 py-1.5">
          <HandCoins size={12} className="text-gold" />
          Offers welcome on every listing
        </span>
      </div>

      {/* Card-type tabs */}
      <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {CARD_TYPES.map((t) => {
          const active = cardType === t.value;
          return (
            <button
              key={t.value}
              onClick={() => setCardType(t.value)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "border-brand-400 bg-brand-500/15 text-white"
                  : "border-ink-700 bg-ink-900 text-slate-400 hover:text-white"
              }`}
            >
              {t.label}
              <span
                className={`ml-1.5 ${active ? "text-brand-300" : "text-slate-500"}`}
              >
                {counts[t.value] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + sort */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <SearchIcon
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search listings by card, set or seller…"
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <ArrowUpDown size={16} className="hidden shrink-0 text-slate-500 sm:block" />
          <Select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortValue)}
            className="w-full sm:w-52"
            aria-label="Sort listings"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Results meta */}
      <p className="mt-5 text-xs font-semibold text-slate-500">
        {results.length} {results.length === 1 ? "listing" : "listings"} ·{" "}
        {activeTypeLabel} · sorted by {activeSortLabel}
      </p>

      {/* Grid */}
      {results.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={<SearchIcon size={28} />}
            title="No listings match"
            body="Try another card type, clear your search, or check back shortly — new cards are listed all day."
          />
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {results.map((listing) => (
            <ListingTile key={listing.id} listing={listing} />
          ))}
        </div>
      )}

      {/* Make an offer */}
      <Card className="mt-10 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold">
          <HandCoins size={22} />
        </div>
        <div className="flex-1">
          <h2 className="text-sm font-bold text-white">
            Not sold on the price? Make an offer.
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            Every listing accepts offers unless the seller turns them off.
            Sellers can accept, counter or decline — and the moment a deal is
            struck, escrow takes over. No awkward DMs, no risky bank transfers.
          </p>
        </div>
        <ButtonLink href="/sign-up" variant="secondary" size="sm">
          Sign up to make offers <ArrowRight size={14} />
        </ButtonLink>
      </Card>

      {/* Trust section */}
      <section className="mt-16">
        <SectionHeading
          center
          eyebrow="Buyer & seller protection"
          title="Protected from checkout to doorstep"
          subtitle="Payments sit in escrow with Stripe until the card is in the buyer's hands and matches its report. Nobody gets paid until everybody is happy."
        />

        {/* Escrow flow */}
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ESCROW_FLOW.map((step, i) => (
            <div key={step.title} className="relative">
              <Card className="h-full p-5">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300">
                    <step.icon size={20} />
                  </div>
                  <span className="text-xs font-extrabold text-slate-600">
                    Step {i + 1}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-bold text-white">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-slate-400">
                  {step.body}
                </p>
              </Card>
              {i < ESCROW_FLOW.length - 1 && (
                <ArrowRight
                  size={16}
                  className="absolute -right-2.5 top-1/2 z-10 hidden -translate-y-1/2 text-slate-600 lg:block"
                  aria-hidden
                />
              )}
            </div>
          ))}
        </div>

        {/* Trust features */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {TRUST_FEATURES.map((f) => (
            <Card key={f.title} className="flex gap-4 p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-ink-800 text-mint">
                <f.icon size={20} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">{f.title}</h3>
                <p className="mt-1 text-xs leading-5 text-slate-400">{f.body}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Seller CTA */}
      <Card className="mt-16 bg-hero-glow p-8 text-center sm:p-12">
        <h2 className="text-xl font-extrabold text-white sm:text-2xl">
          Got cards to sell?
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-400">
          Listing is free — you only pay a fee when a card sells, from 10% on
          the free plan down to 1% with a Dealer badge. Every AI-graded listing
          ships with the condition report that makes buyers commit.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/sell-trading-cards" variant="gradient">
            Start selling <ArrowRight size={16} />
          </ButtonLink>
          <ButtonLink href="/pricing" variant="secondary">
            See fees by plan
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}
