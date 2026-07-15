"use client";

import { useState } from "react";
import { Check, Percent, Zap } from "lucide-react";
import type { PricingTier } from "@/lib/types";
import { PRICING_TIERS } from "@/lib/data";
import { gbp } from "@/lib/format";
import { Badge, ButtonLink, Card } from "@/components/ui";

type Billing = "monthly" | "annual";

function annualAmount(tier: PricingTier): string {
  const annual = tier.annual ?? tier.monthly;
  const amount = annual.split("/")[0];
  return amount ?? annual;
}

function monthlyEquivalent(tier: PricingTier): string | null {
  const value = Number(annualAmount(tier).replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(value) || value <= 0) return null;
  return gbp(value / 12);
}

function TierCard({ tier, billing }: { tier: PricingTier; billing: Billing }) {
  const isFree = tier.monthly === "Free";
  const showAnnual = !isFree && (tier.annualOnly === true || billing === "annual");
  const amount = showAnnual ? annualAmount(tier) : tier.monthly;
  const period = isFree ? null : showAnnual ? "/year" : "/month";
  const perMonth = showAnnual ? monthlyEquivalent(tier) : null;
  const showSavings =
    tier.annualSavings !== undefined &&
    (tier.annualOnly === true || billing === "annual");

  return (
    <Card
      className={`relative flex h-full flex-col p-6 ${
        tier.highlighted
          ? "border-brand-500/60 shadow-glow ring-1 ring-brand-500/40"
          : ""
      }`}
    >
      {tier.badge && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge tone={tier.badge === "NEW" ? "gold" : "brand"}>{tier.badge}</Badge>
        </div>
      )}

      <h3 className="text-lg font-extrabold text-white">{tier.name}</h3>
      <p className="mt-1 min-h-[40px] text-xs leading-5 text-slate-400">
        {tier.tagline}
      </p>

      <div className="mt-4 flex items-end gap-1">
        <span className="text-4xl font-extrabold tracking-tight text-white">
          {amount}
        </span>
        {period && (
          <span className="pb-1 text-sm font-semibold text-slate-500">{period}</span>
        )}
      </div>

      <div className="mt-2 min-h-[44px] space-y-1.5">
        {isFree && (
          <p className="text-xs text-slate-500">
            Free forever — no card details needed.
          </p>
        )}
        {tier.annualOnly && (
          <p className="text-xs font-semibold text-gold">Annual billing only</p>
        )}
        {showSavings && tier.annualSavings && (
          <Badge tone="mint">{tier.annualSavings}</Badge>
        )}
        {showAnnual && perMonth && (
          <p className="text-xs text-slate-500">≈ {perMonth}/month</p>
        )}
        {!isFree && !showAnnual && tier.annual && (
          <p className="text-xs text-slate-500">
            or {tier.annual} billed annually
          </p>
        )}
      </div>

      <div className="mt-4 flex items-center gap-3 rounded-lg border border-ink-700/60 bg-ink-900 px-3.5 py-3">
        <Zap size={16} className="shrink-0 text-brand-400" />
        <p className="text-xs text-slate-400">
          <span className="text-xl font-extrabold text-white">
            {tier.gradesPerMonth}
          </span>{" "}
          {tier.id === "explorer"
            ? "free AI grade on signup"
            : "AI grades per month"}
        </p>
      </div>

      <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-300">
        <Percent size={13} className="shrink-0 text-accent-400" />
        {tier.marketplaceFee}
      </p>

      <ButtonLink
        href={tier.id === "dealer" ? "/contact" : "/sign-up"}
        variant={tier.highlighted ? "gradient" : "secondary"}
        className="mt-5 w-full"
      >
        {tier.cta}
      </ButtonLink>

      <div className="mt-5 border-t border-ink-700/60 pt-5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          What&apos;s included
        </p>
        <ul className="mt-3 space-y-2.5">
          {tier.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-xs text-slate-400">
              <Check size={14} className="mt-0.5 shrink-0 text-mint" />
              {feature}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export default function PricingTiers() {
  const [billing, setBilling] = useState<Billing>("monthly");

  return (
    <div>
      <div className="flex flex-col items-center gap-2">
        <div
          className="inline-flex items-center rounded-full border border-ink-700 bg-ink-900 p-1"
          role="group"
          aria-label="Billing period"
        >
          <button
            type="button"
            onClick={() => setBilling("monthly")}
            aria-pressed={billing === "monthly"}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
              billing === "monthly"
                ? "bg-brand-500 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBilling("annual")}
            aria-pressed={billing === "annual"}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
              billing === "annual"
                ? "bg-brand-500 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Annual
          </button>
        </div>
        <p className="text-xs font-semibold text-mint">
          Save up to £100/year with annual billing
        </p>
      </div>

      <div className="mt-10 grid items-stretch gap-5 pt-3 md:grid-cols-2 xl:grid-cols-4">
        {PRICING_TIERS.map((tier) => (
          <TierCard key={tier.id} tier={tier} billing={billing} />
        ))}
      </div>

      <p className="mt-6 text-center text-xs text-slate-500">
        All prices in GBP and include VAT. Upgrade, downgrade or cancel at any
        time — changes are prorated automatically.
      </p>
    </div>
  );
}
