"use client";

import { useMemo, useState } from "react";
import { CalendarClock, TrendingDown, TrendingUp } from "lucide-react";
import { AreaChart } from "@/components/charts";
import { Card } from "@/components/ui";
import { portfolioHistory } from "@/lib/data";
import { gbp, pct } from "@/lib/format";

const RANGES = [
  { id: "7d", label: "7D", days: 7, caption: "past 7 days" },
  { id: "1m", label: "1M", days: 30, caption: "past month" },
  { id: "3m", label: "3M", days: 90, caption: "past 3 months" },
  { id: "1y", label: "1Y", days: 365, caption: "past year" },
  { id: "all", label: "All", days: 366, caption: "since you started tracking" },
] as const;

type RangeId = (typeof RANGES)[number]["id"];

export function PortfolioChart() {
  const [rangeId, setRangeId] = useState<RangeId>("1m");
  const range = RANGES.find((r) => r.id === rangeId) ?? RANGES[1];
  const points = useMemo(() => portfolioHistory(range.days), [range]);

  const first = points[0];
  const last = points[points.length - 1];
  const current = last?.value ?? 0;
  const change = first && last ? last.value - first.value : 0;
  const changePct = first && first.value > 0 ? (change / first.value) * 100 : 0;
  const up = change >= 0;

  const values = points.map((p) => p.value);
  const high = values.length > 0 ? Math.max(...values) : 0;
  const low = values.length > 0 ? Math.min(...values) : 0;

  return (
    <Card className="flex h-full flex-col p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Portfolio value
          </p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="text-3xl font-extrabold text-white">{gbp(current)}</p>
            <p
              className={`flex items-center gap-1 text-xs font-bold ${
                up ? "text-mint" : "text-danger"
              }`}
            >
              {up ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {change >= 0 ? "+" : ""}
              {gbp(change)} ({pct(changePct)})
            </p>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">{range.caption}</p>
        </div>

        <div
          className="flex items-center gap-1 rounded-full border border-ink-700 bg-ink-900 p-1"
          role="tablist"
          aria-label="Chart time range"
        >
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={r.id === rangeId}
              onClick={() => setRangeId(r.id)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                r.id === rangeId
                  ? "bg-brand-500 text-white shadow-glow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex-1">
        <AreaChart points={points} height={240} id="dash-portfolio" />
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 border-t border-ink-700/60 pt-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Range low
          </p>
          <p className="mt-0.5 text-sm font-bold text-slate-200">{gbp(low)}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Range high
          </p>
          <p className="mt-0.5 text-sm font-bold text-slate-200">{gbp(high)}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Net change
          </p>
          <p
            className={`mt-0.5 text-sm font-bold ${up ? "text-mint" : "text-danger"}`}
          >
            {change >= 0 ? "+" : ""}
            {gbp(change)}
          </p>
        </div>
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
        <CalendarClock size={12} />
        Updated daily from market comparables · last sync 15 Jul 2026
      </p>
    </Card>
  );
}
