"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Eye,
  Minus,
  Pencil,
  Plus,
  ReceiptText,
  Sparkles,
  Store,
  Tag,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { LISTINGS, gameInfo } from "@/lib/data";
import { gbp, shortDate } from "@/lib/format";
import type { Listing } from "@/lib/types";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardArt,
  EmptyState,
  Stat,
} from "@/components/ui";

type ListingStatus = "active" | "sold" | "draft";
type Tab = "all" | ListingStatus;

interface MyListing {
  listing: Listing;
  status: ListingStatus;
}

// Deterministic status assignment over the first 7 marketplace listings:
// 4 active, 2 sold, 1 draft.
const STATUS_ORDER: ListingStatus[] = [
  "active",
  "sold",
  "active",
  "draft",
  "active",
  "sold",
  "active",
];

const MY_LISTINGS: MyListing[] = LISTINGS.slice(0, 7).map((listing, i) => ({
  listing,
  status: STATUS_ORDER[i] ?? "active",
}));

const STATUS_META: Record<
  ListingStatus,
  { label: string; tone: "mint" | "neutral" | "gold" }
> = {
  active: { label: "Active", tone: "mint" },
  sold: { label: "Sold", tone: "neutral" },
  draft: { label: "Draft", tone: "gold" },
};

function marketDelta(listing: Listing): number {
  return (
    ((listing.price - listing.card.marketValue) / listing.card.marketValue) *
    100
  );
}

function MarketBadge({ listing }: { listing: Listing }) {
  const delta = marketDelta(listing);
  if (Math.abs(delta) < 2) {
    return (
      <Badge tone="neutral">
        <Minus size={11} /> At market
      </Badge>
    );
  }
  if (delta > 0) {
    return (
      <Badge tone="gold">
        <ArrowUpRight size={11} /> {delta.toFixed(0)}% above
      </Badge>
    );
  }
  return (
    <Badge tone="mint">
      <ArrowDownRight size={11} /> {Math.abs(delta).toFixed(0)}% below
    </Badge>
  );
}

export default function MyListingsPage() {
  const [tab, setTab] = useState<Tab>("all");

  const active = MY_LISTINGS.filter((m) => m.status === "active");
  const sold = MY_LISTINGS.filter((m) => m.status === "sold");
  const drafts = MY_LISTINGS.filter((m) => m.status === "draft");

  const activeAsk = active.reduce((s, m) => s + m.listing.price, 0);
  const activeWatchers = active.reduce((s, m) => s + m.listing.watchers, 0);
  const soldValue = sold.reduce((s, m) => s + m.listing.price, 0);
  const feesPaid = Math.round(soldValue * 0.05);

  const tabs: Array<{ id: Tab; label: string; count: number }> = [
    { id: "all", label: "All", count: MY_LISTINGS.length },
    { id: "active", label: "Active", count: active.length },
    { id: "sold", label: "Sold", count: sold.length },
    { id: "draft", label: "Draft", count: drafts.length },
  ];

  const filtered =
    tab === "all" ? MY_LISTINGS : MY_LISTINGS.filter((m) => m.status === tab);

  return (
    <DashboardShell
      title="My Listings"
      subtitle="Manage your marketplace listings, prices and drafts"
      actions={
        <Button size="sm" className="hidden sm:inline-flex">
          <Plus size={14} /> New listing
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Headline stats */}
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <Stat
            label="Active listings"
            value={String(active.length)}
            sub={`${gbp(activeAsk)} total ask`}
          />
          <Stat
            label="Watchers"
            value={String(activeWatchers)}
            sub="+5 this week"
            tone="mint"
          />
          <Stat
            label="Sold this month"
            value={String(sold.length)}
            sub={`${gbp(soldValue)} in sales`}
            tone="mint"
          />
          <Stat
            label="Fees paid"
            value={gbp(feesPaid)}
            sub="Collector plan · 5% per sale"
          />
        </div>

        {/* Repricing insight — Dealer teaser */}
        <Card className="relative overflow-hidden p-5">
          <div className="pointer-events-none absolute inset-0 bg-brand-gradient opacity-[0.06]" />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold">
                <Sparkles size={18} />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-white">
                    Repricing insight
                  </h2>
                  <Badge tone="gold">Dealer feature</Badge>
                </div>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-400">
                  3 of your listings are priced 8% above comparable sales —
                  repricing could sell them 2× faster. The Dealer plan suggests
                  a new ask for every listing, refreshed daily from live
                  comparable sales.
                </p>
              </div>
            </div>
            <ButtonLink
              href="/pricing"
              variant="gradient"
              size="sm"
              className="shrink-0 self-start sm:self-center"
            >
              Unlock repricing <ArrowUpRight size={14} />
            </ButtonLink>
          </div>
        </Card>

        {/* Status tabs */}
        <div className="flex gap-2 border-b border-ink-700/60">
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

        {/* Listings table */}
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Store size={28} />}
            title="No listings here yet"
            body="Grade a card, set your price and it goes live on the marketplace in minutes."
            action={
              <Button size="sm">
                <Plus size={14} /> New listing
              </Button>
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-sm">
                <thead>
                  <tr className="border-b border-ink-700/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">Card</th>
                    <th className="px-5 py-3 text-right">Listed price</th>
                    <th className="px-5 py-3">vs market</th>
                    <th className="px-5 py-3 text-right">Watchers</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Listed</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-700/40">
                  {filtered.map(({ listing, status }) => {
                    const { card } = listing;
                    const game = gameInfo(card.game);
                    const meta = STATUS_META[status];
                    return (
                      <tr
                        key={listing.id}
                        className="transition-colors hover:bg-ink-800/40"
                      >
                        <td className="px-5 py-3.5">
                          <span className="flex items-center gap-3">
                            <span className="w-11 shrink-0">
                              <CardArt
                                hue={card.imageHue}
                                name={card.name}
                                setName={card.setName}
                              />
                            </span>
                            <span className="min-w-0">
                              <Link
                                href={`/grades/${card.certId}`}
                                className="block max-w-[220px] truncate font-bold text-white transition-colors hover:text-brand-300"
                              >
                                {card.name}
                              </Link>
                              <span className="block max-w-[220px] truncate text-xs text-slate-500">
                                {card.setName} · {game.emoji} {game.short} · AI{" "}
                                {card.grade}
                              </span>
                            </span>
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span className="block font-extrabold text-white">
                            {gbp(listing.price)}
                          </span>
                          <span className="block text-[11px] text-slate-500">
                            market {gbp(card.marketValue)}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <MarketBadge listing={listing} />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {status === "draft" ? (
                            <span className="text-slate-600">—</span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-slate-300">
                              <Eye size={13} className="text-slate-500" />
                              {listing.watchers}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-400">
                          {status === "draft"
                            ? "Not published"
                            : shortDate(listing.listedAt)}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="flex justify-end gap-2">
                            {status === "sold" ? (
                              <Button variant="ghost" size="sm">
                                <ReceiptText size={13} /> View sale
                              </Button>
                            ) : (
                              <>
                                <Button variant="secondary" size="sm">
                                  <Pencil size={13} /> Edit
                                </Button>
                                <Button variant="secondary" size="sm">
                                  <Tag size={13} /> Reprice
                                </Button>
                              </>
                            )}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-ink-700/60 bg-ink-900/60 px-5 py-3">
              <p className="text-[11px] text-slate-500">
                Showing {filtered.length} of {MY_LISTINGS.length} listings ·
                sorted by most recent
              </p>
              <Link
                href="/marketplace"
                className="text-[11px] font-bold text-brand-300 transition-colors hover:text-brand-400"
              >
                View your shop on the marketplace →
              </Link>
            </div>
          </Card>
        )}

        {/* Fees note */}
        <Card className="flex flex-col gap-3 border-dashed p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-5 text-slate-400">
            Marketplace fees on your <strong className="text-slate-200">Collector</strong>{" "}
            plan: <strong className="text-slate-200">5% per completed sale</strong>{" "}
            (Explorer 10% · Pro Seller 2.5% · Dealer 1%). Fees are deducted
            automatically when escrow releases — you never pay to list.
          </p>
          <Link
            href="/pricing"
            className="shrink-0 text-xs font-bold text-brand-300 transition-colors hover:text-brand-400"
          >
            Compare plans →
          </Link>
        </Card>
      </div>
    </DashboardShell>
  );
}
