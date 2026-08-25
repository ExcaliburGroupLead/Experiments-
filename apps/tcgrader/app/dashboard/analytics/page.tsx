import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Check,
  Download,
  LayoutGrid,
  Link2,
  Lock,
  Search,
  Star,
  Truck,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AreaChart } from "@/components/charts";
import { LISTINGS, gameInfo, portfolioHistory } from "@/lib/data";
import { gbp } from "@/lib/format";
import type { Listing } from "@/lib/types";
import {
  Badge,
  ButtonLink,
  Card,
  CardArt,
  ProgressBar,
  Stat,
} from "@/components/ui";

export const metadata: Metadata = {
  title: "Seller Analytics",
};

// Sales revenue series derived from the shared portfolio history so the
// numbers stay deterministic between server and client renders.
const SALES_SERIES = portfolioHistory(90).map((p) => ({
  date: p.date,
  value: Math.round(p.value * 0.14),
}));

// Mirrors the status split used on /dashboard/listings (4 active, 2 sold, 1 draft).
const STATUS_ORDER = [
  "active",
  "sold",
  "active",
  "draft",
  "active",
  "sold",
  "active",
] as const;

type PerformerStatus = (typeof STATUS_ORDER)[number];

interface Performer {
  listing: Listing;
  status: PerformerStatus;
  impressions: number;
}

const TOP_PERFORMERS: Performer[] = LISTINGS.slice(0, 7)
  .map((listing, i) => ({
    listing,
    status: STATUS_ORDER[i] ?? ("active" as PerformerStatus),
    impressions: 260 + listing.watchers * 31,
  }))
  .filter((p) => p.status !== "draft")
  .sort((a, b) => b.listing.watchers - a.listing.watchers)
  .slice(0, 5);

const TRAFFIC_SOURCES = [
  { label: "Marketplace search", value: 46, icon: Search },
  { label: "Category pages", value: 27, icon: LayoutGrid },
  { label: "Direct & shared links", value: 17, icon: Link2 },
  { label: "Alerts", value: 10, icon: Bell },
];

const LOCKED_FEATURES = [
  "Price elasticity per card",
  "Automated repricing suggestions",
  "Competitor ask tracking",
  "CSV export & full API access",
];

function SectionTitle({
  title,
  href,
  linkLabel,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
        {title}
      </h2>
      {href && linkLabel && (
        <Link
          href={href}
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-400 transition-colors hover:text-brand-300"
        >
          {linkLabel} <ArrowRight size={13} />
        </Link>
      )}
    </div>
  );
}

export default function SellerAnalyticsPage() {
  const lastPoint = SALES_SERIES[SALES_SERIES.length - 1];
  const rolling30 = lastPoint?.value ?? 0;

  return (
    <DashboardShell
      title="Seller Analytics"
      subtitle="Sales performance, listing traffic and buyer behaviour"
      actions={
        <ButtonLink
          href="/pricing"
          size="sm"
          variant="secondary"
          className="hidden sm:inline-flex"
        >
          <Download size={14} /> Export CSV
          <span className="rounded bg-gold/15 px-1 text-[9px] font-bold text-gold">
            DEALER
          </span>
        </ButtonLink>
      }
    >
      <div className="space-y-8">
        {/* Headline stats */}
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <Stat
            label="Sales this month"
            value="£1,284"
            sub="+18% vs June"
            tone="mint"
          />
          <Stat
            label="Sell-through rate"
            value="64%"
            sub="listings sold within 30 days"
          />
          <Stat
            label="Avg time to sale"
            value="3.2 days"
            sub="−0.8 days vs last month"
            tone="mint"
          />
          <Stat
            label="Repeat buyers"
            value="28%"
            sub="of sales from returning buyers"
          />
        </div>

        {/* Sales chart + traffic sources */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
                  Sales — last 90 days
                </h2>
                <p className="mt-2 text-2xl font-extrabold text-white">
                  {gbp(rolling30)}
                  <span className="ml-2 align-middle text-xs font-semibold text-mint">
                    +18% vs previous period
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Rolling 30-day revenue · escrow-cleared orders only
                </p>
              </div>
              <div className="flex gap-1 rounded-lg border border-ink-700 bg-ink-900 p-1 text-xs font-semibold">
                <span className="rounded-md px-2.5 py-1 text-slate-500">
                  30d
                </span>
                <span className="rounded-md bg-brand-500/15 px-2.5 py-1 text-brand-300">
                  90d
                </span>
                <span className="rounded-md px-2.5 py-1 text-slate-500">
                  12m
                </span>
              </div>
            </div>
            <div className="mt-4">
              <AreaChart points={SALES_SERIES} height={220} id="sales" />
            </div>
          </Card>

          <Card className="flex flex-col p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
              Traffic sources
            </h2>
            <p className="mt-1 text-[11px] text-slate-500">
              Where buyers found your listings — last 30 days
            </p>
            <ul className="mt-5 flex flex-1 flex-col gap-5">
              {TRAFFIC_SOURCES.map((src) => {
                const Icon = src.icon;
                return (
                  <li key={src.label}>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-500/15 text-brand-300">
                          <Icon size={12} />
                        </span>
                        {src.label}
                      </span>
                      <span className="text-xs font-bold text-white">
                        {src.value}%
                      </span>
                    </div>
                    <ProgressBar value={src.value} />
                  </li>
                );
              })}
            </ul>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink-700/60 pt-4 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <Star size={12} className="text-gold" /> 4.9 average buyer
                feedback
              </span>
              <span className="flex items-center gap-1.5">
                <Truck size={12} className="text-mint" /> 96% dispatched within
                48h
              </span>
            </div>
          </Card>
        </div>

        {/* Top performing listings */}
        <section>
          <SectionTitle
            title="Top performing listings"
            href="/dashboard/listings"
            linkLabel="Manage listings"
          />
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-ink-700/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">Listing</th>
                    <th className="px-5 py-3 text-right">Impressions</th>
                    <th className="px-5 py-3 text-right">Watchers</th>
                    <th className="px-5 py-3 text-right">Watch rate</th>
                    <th className="px-5 py-3 text-right">Ask price</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-700/40">
                  {TOP_PERFORMERS.map(({ listing, status, impressions }) => {
                    const { card } = listing;
                    const game = gameInfo(card.game);
                    const watchRate =
                      impressions > 0
                        ? ((listing.watchers / impressions) * 100).toFixed(1)
                        : "0.0";
                    return (
                      <tr
                        key={listing.id}
                        className="transition-colors hover:bg-ink-800/40"
                      >
                        <td className="px-5 py-3.5">
                          <span className="flex items-center gap-3">
                            <span className="w-9 shrink-0">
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
                                {card.setName} · {game.emoji} {game.short}
                              </span>
                            </span>
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right text-slate-300">
                          {impressions.toLocaleString("en-GB")}
                        </td>
                        <td className="px-5 py-3.5 text-right text-slate-300">
                          {listing.watchers}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold text-slate-200">
                          {watchRate}%
                        </td>
                        <td className="px-5 py-3.5 text-right font-extrabold text-white">
                          {gbp(listing.price)}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge tone={status === "active" ? "mint" : "neutral"}>
                            {status === "active" ? "Active" : "Sold"}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          <p className="mt-2 text-[11px] text-slate-500">
            Impressions count marketplace search and category page views.
            Updated hourly.
          </p>
        </section>

        {/* Locked features banner */}
        <Card className="relative overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-0 bg-brand-gradient opacity-[0.07]" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold/10 text-gold">
                  <Lock size={18} />
                </span>
                <h2 className="text-lg font-extrabold text-white">
                  Advanced analytics & repricing insights
                </h2>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-400">
                Advanced analytics & repricing insights are part of the Pro
                Seller and Dealer plans. See exactly why a listing stalls, what
                comparable copies sold for and the ask most likely to sell this
                week.
              </p>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {LOCKED_FEATURES.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-center gap-2 text-xs font-semibold text-slate-300"
                  >
                    <Check size={14} className="shrink-0 text-mint" />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:flex-row lg:w-auto lg:flex-col">
              <ButtonLink href="/pricing" variant="gradient">
                Upgrade to Pro Seller
              </ButtonLink>
              <ButtonLink href="/pricing" variant="secondary">
                Compare plans
              </ButtonLink>
            </div>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
