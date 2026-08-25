import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  ChevronDown,
  Coins,
  Gift,
  MessagesSquare,
  Percent,
  Repeat,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Store,
  Timer,
  TrendingUp,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import type { FaqItem } from "@/lib/types";
import { FAQS, GAMES, PRICING_TIERS, SITE_STATS } from "@/lib/data";
import { gbp } from "@/lib/format";
import {
  Badge,
  ButtonLink,
  Card,
  ProgressBar,
  SectionHeading,
  Stat,
} from "@/components/ui";
import PricingTiers from "./PricingTiers";

export const metadata: Metadata = {
  title: "Pricing - AI Card Grading Plans",
  description:
    "Start grading free with 1 credit on signup, then pay as you go from £0.99 a grade or subscribe from £9.99/month. Marketplace, authentication and community are free for everyone.",
};

/* ------------------------------------------------------------------ */
/* Static page data                                                    */
/* ------------------------------------------------------------------ */

const CREDIT_BUNDLES: Array<{
  credits: number;
  price: number;
  perGrade: number;
  note?: string;
}> = [
  { credits: 1, price: 0.99, perGrade: 0.99 },
  { credits: 10, price: 8.99, perGrade: 0.9, note: "Save 9%" },
  { credits: 25, price: 19.99, perGrade: 0.8, note: "Most popular" },
  { credits: 100, price: 69.99, perGrade: 0.7, note: "Best value" },
];

const EXAMPLE_SALE = 250;

const FEE_PCT: Record<string, number> = {
  explorer: 10,
  collector: 5,
  "pro-seller": 2.5,
  dealer: 1,
};

const FREE_FOR_EVERYONE: Array<{
  icon: typeof Store;
  title: string;
  body: string;
}> = [
  {
    icon: Store,
    title: "Marketplace",
    body: "Browse, watch and buy from every listing — escrow-protected payments included, on every plan.",
  },
  {
    icon: ShieldCheck,
    title: "Authentication",
    body: "View authentication results and community verdicts on any card, whether you subscribe or not.",
  },
  {
    icon: MessagesSquare,
    title: "Community",
    body: "Read every group and post for free. Paid tiers unlock unlimited posting and group creation.",
  },
];

const EARN_WAYS: Array<{
  icon: typeof Camera;
  title: string;
  body: string;
}> = [
  {
    icon: ScanLine,
    title: "Grade cards",
    body: "Every card you grade earns points — and grading streaks stack bonus multipliers on top.",
  },
  {
    icon: ShieldCheck,
    title: "Vote on authenticity",
    body: "Help verify community submissions. Accurate voters climb the leaderboard and earn more per vote.",
  },
  {
    icon: MessagesSquare,
    title: "Contribute to groups",
    body: "Quality posts, answers and set guides earn points when the community upvotes them.",
  },
  {
    icon: Store,
    title: "Sell on the marketplace",
    body: "Completed sales with five-star feedback earn a points bonus on top of your payout.",
  },
];

const EXTRA_BILLING_FAQS: FaqItem[] = [
  {
    q: "Can I change or cancel my plan?",
    a: "Yes — upgrade, downgrade or cancel at any time from account settings. Upgrades apply immediately with a prorated charge; downgrades and cancellations take effect at the end of the current billing period, and you keep everything you have already paid for until then.",
  },
  {
    q: "Do unused monthly grades roll over?",
    a: "Monthly plan allowances reset at the start of each billing cycle. Credits you buy separately are different — they never expire and stack on top of any plan allowance, so pay-as-you-go top-ups are never wasted.",
  },
  {
    q: "Why is the Dealer plan annual-only?",
    a: "Dealer includes full REST API access, CSV batch grading, webhook notifications and onboarding for stores — infrastructure we provision per account. Billing it annually at £499.99 keeps that sustainable and saves you £100 against paying month to month.",
  },
  {
    q: "What payment methods do you accept?",
    a: "All major debit and credit cards, processed securely by Stripe. Marketplace sales are paid out through the same escrow system that protects your buyers — funds release when the buyer confirms delivery.",
  },
  {
    q: "How do reward points convert to grading credits?",
    a: "Everyone earns points, but converting them into grading credits is a paid-tier perk: Collector unlocks conversion, Pro Seller adds an enhanced multiplier, and Dealer earns bonus credits on bulk grading via the API.",
  },
  {
    q: "Does it cost anything to list a card for sale?",
    a: "No — listing is free on every plan. A marketplace fee applies only when your card actually sells: 10% on Explorer, 5% on Collector, 2.5% on Pro Seller and 1% on Dealer.",
  },
  {
    q: "Do prices include VAT?",
    a: "Yes. All prices shown are in GBP and include VAT, so the number you see is the number you pay.",
  },
];

const FIRST_SHARED_FAQ = FAQS[0];

const BILLING_FAQS: FaqItem[] = [
  ...(FIRST_SHARED_FAQ ? [FIRST_SHARED_FAQ] : []),
  ...EXTRA_BILLING_FAQS,
];

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function PricingPage() {
  return (
    <div className="bg-hero-glow">
      {/* ------------------------------ Hero ------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 pb-12 pt-16 sm:px-6 sm:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <Badge tone="brand" className="mx-auto">
            <Sparkles size={12} /> Simple, honest pricing
          </Badge>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            Choose the perfect plan
          </h1>
          <p className="mt-4 text-base leading-7 text-slate-400">
            Every account starts with a free grade credit — no card details
            needed. Stay free and pay as you go from £0.99 a grade, or
            subscribe for monthly grades, lower marketplace fees and pro
            seller tools. Change or cancel whenever you like.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-400">
            <span className="flex items-center gap-1.5">
              <Zap size={14} className="text-brand-400" /> 1 free credit on signup
            </span>
            <span className="flex items-center gap-1.5">
              <Timer size={14} className="text-brand-400" /> ~
              {SITE_STATS.gradeTimeSeconds} second grading
            </span>
            <span className="flex items-center gap-1.5">
              <BadgeCheck size={14} className="text-brand-400" />{" "}
              {SITE_STATS.cardsGraded} cards graded
            </span>
            <span className="flex items-center gap-1.5">
              <Users size={14} className="text-brand-400" />{" "}
              {SITE_STATS.dailyCollectors} collectors browse daily
            </span>
          </div>
        </div>
      </section>

      {/* ------------------------------ Tiers ----------------------------- */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <PricingTiers />
      </section>

      {/* --------------------- Included on every plan ---------------------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionHeading
            center
            eyebrow="Free for everyone"
            title="The best parts cost nothing"
            subtitle="Subscriptions buy grading volume and seller tools — never access. The marketplace, authentication results and the community are free on every plan, forever."
          />
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {FREE_FOR_EVERYONE.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="p-6">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-mint/10 text-mint">
                    <Icon size={20} />
                  </div>
                  <div className="mt-4 flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-white">
                      {item.title}
                    </h3>
                    <Badge tone="mint">Free</Badge>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{item.body}</p>
                </Card>
              );
            })}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            <span className="mr-1 text-xs font-semibold text-slate-500">
              Every plan grades all six games:
            </span>
            {GAMES.map((game) => (
              <Link key={game.slug} href={`/grade/${game.slug}`}>
                <Badge tone="neutral" className="transition-colors hover:border-brand-500/50 hover:text-white">
                  {game.emoji} {game.short}
                </Badge>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------- Credits ------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid items-start gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="Pay as you go"
              title="No subscription? Grade with credits"
              subtitle="One credit equals one full AI grade — overall grade, four sub-grades, PSA probability estimates and a shareable certificate. Buy exactly as many as you need."
            />
            <ul className="mt-6 space-y-3">
              <li className="flex items-start gap-3 text-sm text-slate-400">
                <Coins size={16} className="mt-0.5 shrink-0 text-brand-400" />
                <span>
                  <span className="font-bold text-white">1 credit = 1 grade.</span>{" "}
                  From £0.99 each, with bigger bundles bringing the per-grade
                  price down to £0.70.
                </span>
              </li>
              <li className="flex items-start gap-3 text-sm text-slate-400">
                <Wallet size={16} className="mt-0.5 shrink-0 text-brand-400" />
                <span>
                  <span className="font-bold text-white">Credits never expire.</span>{" "}
                  They sit in your account until you use them, and stack on top
                  of any plan&apos;s monthly allowance.
                </span>
              </li>
              <li className="flex items-start gap-3 text-sm text-slate-400">
                <Gift size={16} className="mt-0.5 shrink-0 text-brand-400" />
                <span>
                  <span className="font-bold text-white">
                    Your first one is free.
                  </span>{" "}
                  Every new account gets 1 free credit on signup — grade your
                  best card before spending a penny.
                </span>
              </li>
            </ul>
            <p className="mt-5 text-[11px] leading-4 text-slate-500">
              Credits cover grading only — the marketplace, authentication and
              community are free for everyone regardless.
            </p>
          </div>

          <Card className="p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Credit bundles
            </p>
            <ul className="mt-4 space-y-2.5">
              {CREDIT_BUNDLES.map((bundle) => (
                <li
                  key={bundle.credits}
                  className="flex items-center justify-between gap-3 rounded-lg border border-ink-700/60 bg-ink-900 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500/15 text-xs font-extrabold text-brand-300">
                      {bundle.credits}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white">
                        {bundle.credits} credit{bundle.credits > 1 ? "s" : ""}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {gbp(bundle.perGrade)} per grade
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {bundle.note && (
                      <Badge tone={bundle.note === "Best value" ? "gold" : "mint"}>
                        {bundle.note}
                      </Badge>
                    )}
                    <span className="text-sm font-extrabold text-white">
                      {gbp(bundle.price)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <ButtonLink href="/sign-up" variant="secondary" size="sm" className="mt-4 w-full">
              Claim your free credit <ArrowRight size={14} />
            </ButtonLink>
          </Card>
        </div>
      </section>

      {/* -------------------------- Fee ladder ----------------------------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionHeading
            center
            eyebrow="Marketplace fees"
            title="Keep more of every sale"
            subtitle="Listing is always free — a fee applies only when your card sells, and it drops sharply as you move up the ladder. Here's what that means on a typical £250 sale."
          />
          <Card className="mx-auto mt-10 max-w-4xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-ink-700/60 text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3.5 font-semibold">Plan</th>
                    <th className="px-5 py-3.5 font-semibold">Fee</th>
                    <th className="px-5 py-3.5 font-semibold">
                      Fee on a {gbp(EXAMPLE_SALE)} sale
                    </th>
                    <th className="px-5 py-3.5 font-semibold">You keep</th>
                  </tr>
                </thead>
                <tbody>
                  {PRICING_TIERS.map((tier) => {
                    const feePct = FEE_PCT[tier.id] ?? 10;
                    const fee = (EXAMPLE_SALE * feePct) / 100;
                    const keep = EXAMPLE_SALE - fee;
                    return (
                      <tr key={tier.id} className="border-b border-ink-700/40 last:border-0">
                        <td className="px-5 py-4">
                          <span className="font-bold text-white">{tier.name}</span>
                          {tier.highlighted && (
                            <Badge tone="brand" className="ml-2">
                              Most Popular
                            </Badge>
                          )}
                        </td>
                        <td className="px-5 py-4 font-extrabold text-brand-300">
                          {feePct}%
                        </td>
                        <td className="px-5 py-4 text-slate-400">-{gbp(fee)}</td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <span className="w-16 font-extrabold text-mint">
                              {gbp(keep)}
                            </span>
                            <div className="hidden w-28 sm:block">
                              <ProgressBar value={keep} max={EXAMPLE_SALE} tone="mint" />
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          <p className="mx-auto mt-5 max-w-2xl text-center text-xs leading-5 text-slate-500">
            Sell around {gbp(500)} a month and Collector pays for itself in fee
            savings alone — before you count the 25 monthly grades. Volume
            sellers on Dealer keep 99% of every sale.
          </p>
        </div>
      </section>

      {/* ---------------------------- Rewards ------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionHeading
          center
          eyebrow="Rewards"
          title="Earn points. Grade for free."
          subtitle="Everything you already do on TCGrader earns points — grading, authenticating, posting and selling. On paid tiers, points convert straight into grading credits."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {EARN_WAYS.map((way) => {
            const Icon = way.icon;
            return (
              <Card key={way.title} className="p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-500/15 text-accent-400">
                  <Icon size={18} />
                </div>
                <h3 className="mt-3 text-sm font-extrabold text-white">{way.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-slate-400">{way.body}</p>
              </Card>
            );
          })}
        </div>
        <div className="mx-auto mt-6 max-w-4xl rounded-2xl border border-accent-500/25 bg-accent-500/5 p-6">
          <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-500/15 text-accent-400">
              <Repeat size={22} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-extrabold text-white">
                Points → grading credits on paid tiers
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                Explorer earns basic points; Collector unlocks conversion into
                grading credits; Pro Seller adds an enhanced multiplier; Dealer
                earns bonus credits on bulk grading via the API. An active
                Collector typically covers 3–5 extra grades a month from
                points alone.
              </p>
            </div>
            <ButtonLink href="/sign-up" variant="secondary" size="sm">
              Start earning <ArrowRight size={14} />
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* ------------------------- Trust stats ----------------------------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionHeading
            center
            eyebrow="Why collectors pay for it"
            title="Grading you can act on"
            subtitle="Whichever plan you pick, the grades are the same ones the whole platform trusts to buy, sell and submit."
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Cards graded"
              value={SITE_STATS.cardsGraded}
              sub="across six games"
            />
            <Stat
              label="Within 1 point of PSA"
              value={`>${SITE_STATS.psaWithinOnePoint}`}
              sub={`exact match ~${SITE_STATS.psaExactMatch}`}
              tone="mint"
            />
            <Stat
              label="Average grade"
              value={SITE_STATS.averageGrade}
              sub={`only ${SITE_STATS.gemMintRate} reach gem mint`}
            />
            <Stat
              label="Active collectors"
              value={SITE_STATS.dailyCollectors}
              sub={
                <span className="flex items-center gap-1">
                  <TrendingUp size={12} /> browsing daily
                </span>
              }
              tone="mint"
            />
          </div>
        </div>
      </section>

      {/* ------------------------------ FAQ -------------------------------- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionHeading
          center
          eyebrow="Billing FAQs"
          title="Questions about pricing"
          subtitle="The short answers to what collectors ask most before picking a plan."
        />
        <div className="mx-auto mt-10 grid max-w-5xl gap-3 lg:grid-cols-2">
          {BILLING_FAQS.map((faq) => (
            <details
              key={faq.q}
              className="group h-fit rounded-xl border border-ink-700/60 bg-ink-850 shadow-card"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-bold text-white [&::-webkit-details-marker]:hidden">
                {faq.q}
                <ChevronDown
                  size={16}
                  className="shrink-0 text-slate-500 transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="border-t border-ink-700/60 px-5 py-4 text-sm leading-6 text-slate-400">
                {faq.a}
              </p>
            </details>
          ))}
        </div>
        <p className="mt-8 text-center text-xs text-slate-500">
          Something else on your mind? Browse the{" "}
          <Link href="/help-centre" className="font-semibold text-brand-300 hover:text-brand-400">
            help centre
          </Link>{" "}
          or{" "}
          <Link href="/contact" className="font-semibold text-brand-300 hover:text-brand-400">
            contact support
          </Link>
          .
        </p>
      </section>

      {/* ------------------------------ CTA -------------------------------- */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-2xl border border-ink-700/60 bg-ink-900 p-8 sm:p-12">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(70% 90% at 50% 0%, rgb(var(--brand-600) / 0.25) 0%, transparent 70%)",
            }}
            aria-hidden
          />
          <div className="relative mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-extrabold tracking-tight text-white">
              Start free. Upgrade when your collection does.
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              Grade your first card in about {SITE_STATS.gradeTimeSeconds}{" "}
              seconds with the free credit on your new account. If you ever
              need more, plans start at £9.99/month — and{" "}
              {SITE_STATS.dailyCollectors} active collectors are already
              browsing what you grade.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <ButtonLink href="/sign-up" variant="gradient" size="lg">
                <Camera size={16} /> Grade your first card free
              </ButtonLink>
              <ButtonLink href="/contact" variant="secondary" size="lg">
                Talk to us about Dealer
              </ButtonLink>
            </div>
            <p className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span className="flex items-center gap-1">
                <Zap size={12} /> 1 free credit on signup
              </span>
              <span className="flex items-center gap-1">
                <Coins size={12} /> credits from £0.99
              </span>
              <span className="flex items-center gap-1">
                <Percent size={12} /> fees from 1%
              </span>
              <span className="flex items-center gap-1">
                <ShieldCheck size={12} /> cancel any time
              </span>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
