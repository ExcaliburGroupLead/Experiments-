import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Copy,
  Gift,
  Info,
  PieChart,
  ScanLine,
  Store,
  TrendingUp,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { GradedCardTile } from "@/components/CardTile";
import { Sparkline } from "@/components/charts";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Input,
  ProgressBar,
  Stat,
} from "@/components/ui";
import {
  ALERT_EVENTS,
  COLLECTION_CATEGORIES,
  MASTER_SETS,
  MY_CARDS,
  gameInfo,
  portfolioHistory,
} from "@/lib/data";
import { gbp, relativeTime } from "@/lib/format";
import type { AlertEvent } from "@/lib/types";
import { PortfolioChart } from "./PortfolioChart";

export const metadata: Metadata = {
  title: "Dashboard",
};

const KIND_ICON: Record<AlertEvent["kind"], typeof TrendingUp> = {
  price: TrendingUp,
  market: Store,
  portfolio: PieChart,
  grading: ScanLine,
  system: Info,
};

const KIND_TONE: Record<AlertEvent["kind"], string> = {
  price: "bg-brand-500/15 text-brand-300",
  market: "bg-gold/10 text-gold",
  portfolio: "bg-accent-500/15 text-accent-400",
  grading: "bg-mint/10 text-mint",
  system: "bg-ink-800 text-slate-400",
};

function plLabel(v: number): string {
  return `${v >= 0 ? "+" : ""}${gbp(v)}`;
}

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

export default function DashboardOverviewPage() {
  const totalCards = COLLECTION_CATEGORIES.reduce((s, c) => s + c.cards, 0);
  const totalValue = COLLECTION_CATEGORIES.reduce((s, c) => s + c.value, 0);
  const totalPL = COLLECTION_CATEGORIES.reduce((s, c) => s + c.profitLoss, 0);

  // Deterministic per-row trend slices carved out of the shared portfolio series.
  const trendBase = portfolioHistory(90);

  const recentGrades = [...MY_CARDS]
    .sort((a, b) => b.gradedAt.localeCompare(a.gradedAt))
    .slice(0, 4);

  const recentAlerts = [...ALERT_EVENTS]
    .sort((a, b) => b.firedAt.localeCompare(a.firedAt))
    .slice(0, 3);

  return (
    <DashboardShell
      title="Dashboard"
      subtitle="Welcome back, parth"
      actions={
        <ButtonLink
          href="/grade"
          size="sm"
          variant="primary"
          className="hidden sm:inline-flex"
        >
          <ScanLine size={14} /> Grade a card
        </ButtonLink>
      }
    >
      <div className="space-y-8">
        {/* Headline stats */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat
            label="Portfolio value"
            value={gbp(totalValue)}
            sub="+2.1% this week"
            tone="mint"
          />
          <Stat
            label="Cards in collection"
            value={String(totalCards)}
            sub="across 5 categories · 4 master sets"
          />
          <Stat
            label="Grade credits"
            value="17 / 25"
            sub="Collector plan · resets 1 Aug 2026"
          />
          <Stat
            label="Active listings"
            value="4"
            sub="12 watchers across listings"
          />
        </div>

        {/* Portfolio chart + alert activity */}
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <PortfolioChart />
          </div>

          <Card className="flex flex-col p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
                Alert activity
              </h2>
              <Link
                href="/dashboard/alerts"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-400 transition-colors hover:text-brand-300"
              >
                View all <ArrowRight size={13} />
              </Link>
            </div>

            <ul className="mt-4 flex flex-1 flex-col gap-3">
              {recentAlerts.map((ev) => {
                const Icon = KIND_ICON[ev.kind];
                return (
                  <li
                    key={ev.id}
                    className="flex gap-3 rounded-lg border border-ink-700/50 bg-ink-900 p-3"
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${KIND_TONE[ev.kind]}`}
                    >
                      <Icon size={15} />
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-white">
                        {!ev.read && (
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400"
                            title="Unread"
                          />
                        )}
                        <span className="truncate">{ev.title}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
                        {ev.detail}
                      </p>
                      <p className="mt-1 text-[10px] font-medium text-slate-600">
                        {relativeTime(ev.firedAt)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>

            <ButtonLink
              href="/dashboard/alerts"
              variant="secondary"
              size="sm"
              className="mt-4"
            >
              <Bell size={14} /> Manage alerts
            </ButtonLink>
          </Card>
        </div>

        {/* Profit / loss per category */}
        <section>
          <SectionTitle
            title="Profit / loss by category"
            href="/dashboard/collection"
            linkLabel="Open collection"
          />
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-ink-700/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3 text-right">Cards</th>
                    <th className="px-5 py-3 text-right">Value</th>
                    <th className="px-5 py-3 text-right">Share</th>
                    <th className="px-5 py-3 text-right">P/L (30 days)</th>
                    <th className="px-5 py-3 text-right">Trend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-700/40">
                  {COLLECTION_CATEGORIES.map((cat, idx) => {
                    const game = gameInfo(cat.game);
                    const positive = cat.profitLoss >= 0;
                    const slice = trendBase.slice(idx * 12, idx * 12 + 30);
                    const trend = positive ? slice : [...slice].reverse();
                    const share =
                      totalValue > 0
                        ? Math.round((cat.value / totalValue) * 100)
                        : 0;
                    return (
                      <tr
                        key={cat.game}
                        className="transition-colors hover:bg-ink-800/40"
                      >
                        <td className="px-5 py-3.5">
                          <span className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-800 text-sm">
                              {game.emoji}
                            </span>
                            <span className="font-bold text-white">
                              {game.name}
                            </span>
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right text-slate-300">
                          {cat.cards}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold text-slate-200">
                          {gbp(cat.value)}
                        </td>
                        <td className="px-5 py-3.5 text-right text-slate-500">
                          {share}%
                        </td>
                        <td
                          className={`px-5 py-3.5 text-right font-bold ${
                            positive ? "text-mint" : "text-danger"
                          }`}
                        >
                          {plLabel(cat.profitLoss)}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="flex justify-end">
                            <Sparkline points={trend} positive={positive} />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-ink-700/60 bg-ink-900/60 text-xs font-bold">
                    <td className="px-5 py-3 text-white">Total</td>
                    <td className="px-5 py-3 text-right text-white">
                      {totalCards}
                    </td>
                    <td className="px-5 py-3 text-right text-white">
                      {gbp(totalValue)}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-500">100%</td>
                    <td
                      className={`px-5 py-3 text-right ${
                        totalPL >= 0 ? "text-mint" : "text-danger"
                      }`}
                    >
                      {plLabel(totalPL)}
                    </td>
                    <td className="px-5 py-3" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        </section>

        {/* Master sets */}
        <section>
          <SectionTitle
            title="Master set progress"
            href="/dashboard/collection"
            linkLabel="Track another set"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            {MASTER_SETS.map((set) => {
              const game = gameInfo(set.game);
              const done =
                set.total > 0 ? Math.round((set.owned / set.total) * 100) : 0;
              const tone = done >= 80 ? "mint" : "brand";
              return (
                <Card key={set.id} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink-800 text-base">
                        {game.emoji}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-white">
                          {set.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {game.name} · Master Set
                        </p>
                      </div>
                    </div>
                    <Badge tone={tone}>{done}%</Badge>
                  </div>
                  <div className="mt-4">
                    <ProgressBar value={set.owned} max={set.total} tone={tone} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">
                      {set.owned} / {set.total} owned
                    </span>
                    <span className="text-slate-500">
                      {set.total - set.owned} to go
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Recent grades */}
        <section>
          <SectionTitle
            title="Recent grades"
            href="/dashboard/collection"
            linkLabel="View collection"
          />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {recentGrades.map((card) => (
              <GradedCardTile key={card.id} card={card} />
            ))}
          </div>
        </section>

        {/* Invite & earn */}
        <Card className="relative overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-0 bg-brand-gradient opacity-[0.07]" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-500/15 text-accent-400">
                  <Gift size={18} />
                </span>
                <h2 className="text-lg font-extrabold text-white">
                  Invite & Earn
                </h2>
                <Badge tone="violet">Referrals</Badge>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-400">
                Share your code and you both get bonus scans — 3 extra grade
                credits each when a friend grades their first card.
              </p>
              <p className="mt-2 text-xs text-slate-500">
                3 friends joined so far · 9 bonus scans earned
              </p>
            </div>
            <div className="flex w-full shrink-0 gap-2 lg:w-auto">
              <Input
                readOnly
                value="TCGR-PARTH-2026"
                aria-label="Your referral code"
                className="font-mono text-center text-sm font-bold tracking-widest lg:w-56"
              />
              <Button variant="gradient" className="shrink-0">
                <Copy size={14} /> Copy code
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
