import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  BarChart3,
  Camera,
  Check,
  ChevronsUp,
  Eye,
  HandCoins,
  Lock,
  PackageCheck,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Store,
  Tags,
  TrendingUp,
} from "lucide-react";
import { GAMES, LISTINGS, PRICING_TIERS, SITE_STATS } from "@/lib/data";
import { gbp } from "@/lib/format";
import {
  Badge,
  ButtonLink,
  Card,
  GradeBadge,
  SectionHeading,
  Stat,
} from "@/components/ui";
import { ListingTile } from "@/components/CardTile";

export const metadata: Metadata = {
  title: "Sell Trading Cards Online - Pokemon, MTG & Sports Card Marketplace",
  description:
    "List graded Pokémon, Magic: The Gathering, Yu-Gi-Oh!, sports, One Piece and Disney Lorcana cards free. Escrow payouts via Stripe, marketplace fees from 1%, and an AI condition report on every listing.",
};

/* ---------- Static content ---------- */

const SELL_STEPS = [
  {
    icon: Camera,
    title: "Grade it",
    body: "Photograph both sides and get a 1–10 AI grade with four sub-grades in about 30 seconds — no shipping, no waiting.",
  },
  {
    icon: Tags,
    title: "List with the AI report",
    body: "Your listing links straight to the full condition report, so buyers verify before they commit. Set a fixed price or take offers.",
  },
  {
    icon: Lock,
    title: "Buyer pays into escrow",
    body: "Stripe captures and holds the buyer's payment. You ship knowing the money is already secured.",
  },
  {
    icon: PackageCheck,
    title: "Ship tracked",
    body: "Send the card with tracked shipping — buyers worldwide, with packaging guidance for slabs and raw cards.",
  },
  {
    icon: Banknote,
    title: "Get paid",
    body: "The buyer confirms the card arrived as described and the funds are released straight to your account.",
  },
];

const SELLER_TOOLS = [
  {
    icon: BarChart3,
    title: "Seller analytics",
    body: "Views, watchers, offers and final sale prices across your whole inventory — see what's moving and what's stalling at a glance.",
  },
  {
    icon: TrendingUp,
    title: "Repricing insights",
    body: "Live comparable sales flag when a listing sits above or below the market, so stock never gathers dust at the wrong price.",
  },
  {
    icon: ChevronsUp,
    title: "Priority placement",
    body: `Pro Seller and Dealer listings surface higher in browse and search — in front of ${SITE_STATS.dailyCollectors} collectors who browse daily.`,
  },
  {
    icon: BadgeCheck,
    title: "Dealer badge",
    body: "A verified badge on your profile and every listing. Buyers pay more, and decide faster, when trust is settled up front.",
  },
];

const SELLER_PERKS: Record<string, string[]> = {
  explorer: [
    "List free, pay only when you sell",
    "Escrow protection on every order",
    "Buy grade credits from £0.99",
  ],
  collector: [
    "List items & message buyers",
    "Standard listing visibility",
    "25 AI grades a month for new stock",
  ],
  "pro-seller": [
    "Featured listing boost",
    "Bulk upload tools",
    "Advanced seller analytics",
  ],
  dealer: [
    "Priority listing placement",
    "Dealer badge on every listing",
    "Repricing insights & full API access",
  ],
};

const TRUST_POINTS = [
  "Every AI-graded listing shows centering, corners, edges and surface — no “condition: see photos” guesswork.",
  `Grades land within 1 point of PSA more than ${SITE_STATS.psaWithinOnePoint} of the time, with an exact match around ${SITE_STATS.psaExactMatch}.`,
  `Only ${SITE_STATS.gemMintRate} of cards reach gem mint — when yours does, the report proves it and the price follows.`,
  "Scam detection screens fake slabs, doctored photos and suspicious accounts out of the marketplace.",
];

const SELLER_FAQ = [
  {
    q: "What does it cost to list?",
    a: "Nothing. Listing is free on every plan — you pay a final-value fee only when a card sells: 10% on the free plan, 5% on Collector, 2.5% on Pro Seller and 1% on Dealer.",
  },
  {
    q: "When do I get paid?",
    a: "Funds are released from escrow when the buyer confirms the card arrived as described, or when the inspection window closes. Payouts are handled by Stripe.",
  },
  {
    q: "Do buyers really trust an AI grade?",
    a: `They do — our grades land within 1 point of PSA more than ${SITE_STATS.psaWithinOnePoint} of the time, and every sub-grade is public on the listing. Buyers commit faster when there's nothing left to guess.`,
  },
  {
    q: "Can I sell raw or professionally graded cards?",
    a: "Yes. The marketplace supports raw cards and PSA, BGS and CGC slabs alongside AI-graded listings — though AI-graded cards attract more watchers because the condition is verifiable.",
  },
];

/* ---------- Page-local components ---------- */

function SellerSnapshot() {
  const spotlight = LISTINGS.filter((l) => l.seller === "GemVault Cards").slice(
    0,
    3
  );
  const total = spotlight.reduce((sum, l) => sum + l.price, 0);
  const dealerFee = Math.round(total * 0.01);
  return (
    <Card className="relative p-5 shadow-glow">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300">
            <Store size={18} />
          </div>
          <div>
            <p className="flex items-center gap-1 text-sm font-bold text-white">
              GemVault Cards
              <BadgeCheck size={14} className="text-brand-400" />
            </p>
            <p className="text-[11px] text-slate-500">★ 4.9 · 1,240 sales</p>
          </div>
        </div>
        <Badge tone="gold">Dealer · 1% fee</Badge>
      </div>

      <ul className="mt-4 space-y-2.5">
        {spotlight.map((l) => (
          <li
            key={l.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-ink-700/60 bg-ink-900 p-3"
          >
            <div className="flex min-w-0 items-center gap-3">
              <GradeBadge grade={l.card.grade} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">
                  {l.card.name}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {l.card.setName} · {l.card.cardNumber}
                </p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-extrabold text-white">{gbp(l.price)}</p>
              <p className="flex items-center justify-end gap-1 text-[10px] text-slate-500">
                <Eye size={10} /> {l.watchers} watching
              </p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 rounded-lg border border-ink-700/60 bg-ink-900 p-3 text-[11px] text-slate-400">
        If all three sell:{" "}
        <span className="font-bold text-white">{gbp(total)}</span> in sales ·{" "}
        <span className="font-bold text-gold">{gbp(dealerFee)}</span> Dealer fee ·{" "}
        <span className="font-bold text-mint">{gbp(total - dealerFee)}</span>{" "}
        paid out to you
      </div>
    </Card>
  );
}

/* ---------- Page ---------- */

export default function SellTradingCardsPage() {
  const feeLadder = PRICING_TIERS.map((tier) => ({
    tier,
    fee: tier.marketplaceFee.match(/[\d.]+%/)?.[0] ?? tier.marketplaceFee,
  }));

  const liveListings = [...LISTINGS]
    .sort(
      (a, b) => new Date(b.listedAt).getTime() - new Date(a.listedAt).getTime()
    )
    .slice(0, 5);

  return (
    <div>
      {/* Hero */}
      <section className="bg-hero-glow">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-20">
          <div>
            <Badge tone="brand">
              <Store size={12} /> TCGrader Marketplace
            </Badge>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Sell trading cards to buyers who already trust the grade
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-slate-400 sm:text-base sm:leading-7">
              List free and pay a fee only when a card sells — 10% on the free
              plan, falling to 5%, 2.5% and just 1% with a Dealer badge. Every
              AI-graded listing carries a full condition report, so buyers stop
              haggling over condition and start paying for it.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink href="/sign-up" variant="gradient" size="lg">
                Start selling free <ArrowRight size={16} />
              </ButtonLink>
              <ButtonLink href="/pricing" variant="secondary" size="lg">
                Compare seller plans
              </ButtonLink>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Free to join · 1 free grade credit on signup · no listing fees
            </p>
          </div>
          <SellerSnapshot />
        </div>
      </section>

      {/* Stats strip */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Active collectors"
            value={SITE_STATS.dailyCollectors}
            sub="browse the marketplace daily"
          />
          <Stat
            label="Cards graded"
            value={SITE_STATS.cardsGraded}
            sub={`average grade ${SITE_STATS.averageGrade}`}
          />
          <Stat label="Lowest seller fee" value="1%" sub="with the Dealer plan" />
          <Stat
            label="Cost to list"
            value="£0"
            sub="pay only when a card sells"
            tone="mint"
          />
        </div>
      </section>

      {/* Fee ladder */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <SectionHeading
          center
          eyebrow="Fees"
          title="Fees that fall as you grow"
          subtitle="Every plan lists for free. The final-value fee drops as you upgrade — and Dealers keep 99p in every pound."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {feeLadder.map(({ tier, fee }) => (
            <Card
              key={tier.id}
              className={`flex flex-col p-6 ${
                tier.id === "dealer" ? "border-gold/40" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">{tier.name}</h3>
                {tier.badge && (
                  <Badge tone={tier.id === "dealer" ? "gold" : "brand"}>
                    {tier.badge}
                  </Badge>
                )}
              </div>
              <p className="mt-4 text-4xl font-extrabold text-white">
                {fee}
                <span className="ml-1 text-xs font-semibold text-slate-500">
                  per sale
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {tier.monthly === "Free"
                  ? "Free plan"
                  : `${tier.monthly}/month${tier.annualOnly ? " · billed annually" : ""}`}{" "}
                · {tier.gradesPerMonth} grade
                {tier.gradesPerMonth === 1 ? "" : "s"}/month
              </p>
              <ul className="mt-4 space-y-2 border-t border-ink-700/60 pt-4">
                {(SELLER_PERKS[tier.id] ?? []).map((perk) => (
                  <li
                    key={perk}
                    className="flex items-start gap-2 text-xs leading-5 text-slate-300"
                  >
                    <Check size={14} className="mt-0.5 shrink-0 text-mint" />
                    {perk}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-5">
                <ButtonLink
                  href={tier.id === "explorer" ? "/sign-up" : "/pricing"}
                  variant={tier.id === "dealer" ? "gradient" : "secondary"}
                  size="sm"
                  className="w-full"
                >
                  {tier.cta}
                </ButtonLink>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* How selling works */}
      <section className="border-y border-ink-700/40 bg-ink-900/40">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <SectionHeading
            center
            eyebrow="How it works"
            title="From binder to bank account in five steps"
            subtitle={`Grading takes about ${SITE_STATS.gradeTimeSeconds} seconds, listing takes a minute, and escrow handles the trust so you don't have to.`}
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {SELL_STEPS.map((step, i) => (
              <Card key={step.title} className="p-5">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300">
                    <step.icon size={20} />
                  </div>
                  <span className="text-2xl font-extrabold text-ink-700">
                    {i + 1}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-bold text-white">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-xs leading-5 text-slate-400">
                  {step.body}
                </p>
              </Card>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-mint" /> Escrow payments
              powered by Stripe
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert size={14} className="text-mint" /> Scam detection on
              every listing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <HandCoins size={14} className="text-mint" /> Accept, counter or
              decline offers
            </span>
          </div>
        </div>
      </section>

      {/* Seller tools */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <SectionHeading
          eyebrow="Seller tools"
          title="Tools that do the shopkeeping for you"
          subtitle="Upgraded plans unlock the toolkit serious sellers run their card business on."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SELLER_TOOLS.map((tool) => (
            <Card key={tool.title} className="p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-500/15 text-accent-400">
                <tool.icon size={20} />
              </div>
              <h3 className="mt-4 text-sm font-bold text-white">{tool.title}</h3>
              <p className="mt-1.5 text-xs leading-5 text-slate-400">
                {tool.body}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* Why graded listings sell */}
      <section className="border-y border-ink-700/40 bg-ink-900/40">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="Why it sells"
              title="Buyers pay more when nothing is left to guess"
              subtitle="A card with a verifiable condition report is a different product from a card with three blurry photos."
            />
            <ul className="mt-6 space-y-3">
              {TRUST_POINTS.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-3 text-sm leading-6 text-slate-300"
                >
                  <Check size={16} className="mt-1 shrink-0 text-mint" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Stat
              label="PSA agreement"
              value={`>${SITE_STATS.psaWithinOnePoint}`}
              sub="within 1 point of PSA"
            />
            <Stat
              label="Exact PSA match"
              value={`~${SITE_STATS.psaExactMatch}`}
              sub="of graded cards"
            />
            <Stat
              label="Gem mint rate"
              value={SITE_STATS.gemMintRate}
              sub="scarcity buyers pay for"
              tone="mint"
            />
            <Stat
              label="Grade time"
              value={`~${SITE_STATS.gradeTimeSeconds}s`}
              sub="per card, both sides"
            />
          </div>
        </div>
      </section>

      {/* Supported games */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <SectionHeading
          center
          eyebrow="What you can sell"
          title="Six games, one storefront"
          subtitle="Grade and list across every major TCG and sports cards — all under one seller profile."
        />
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {GAMES.map((game) => (
            <Link
              key={game.slug}
              href={`/grade/${game.slug}`}
              className="inline-flex items-center gap-2 rounded-full border border-ink-700 bg-ink-900 px-4 py-2 text-sm font-semibold text-slate-300 transition-colors hover:border-brand-500/50 hover:text-white"
            >
              <span aria-hidden>{game.emoji}</span> {game.name}
            </Link>
          ))}
        </div>
      </section>

      {/* Live listings preview */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            eyebrow="Live now"
            title="Fresh on the marketplace"
            subtitle={`What ${SITE_STATS.dailyCollectors} daily collectors are browsing right now.`}
          />
          <ButtonLink href="/marketplace" variant="secondary" size="sm">
            Browse all listings <ArrowRight size={14} />
          </ButtonLink>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {liveListings.map((listing) => (
            <ListingTile key={listing.id} listing={listing} />
          ))}
        </div>
      </section>

      {/* Seller FAQ */}
      <section className="border-t border-ink-700/40 bg-ink-900/40">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <SectionHeading
            center
            eyebrow="Seller FAQ"
            title="Before you list your first card"
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {SELLER_FAQ.map((item) => (
              <Card key={item.q} className="p-6">
                <h3 className="text-sm font-bold text-white">{item.q}</h3>
                <p className="mt-2 text-xs leading-5 text-slate-400">{item.a}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <Card className="bg-hero-glow p-10 text-center sm:p-14">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300">
            <ScanLine size={24} />
          </div>
          <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Turn your binder into a storefront
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-400">
            Sign up free, grade your first card on us, and have it listed in
            front of {SITE_STATS.dailyCollectors} collectors within minutes.
            Extra grade credits from £0.99 whenever you need them.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/sign-up" variant="gradient" size="lg">
              Create your free account <ArrowRight size={16} />
            </ButtonLink>
            <ButtonLink href="/pricing" variant="secondary" size="lg">
              View pricing
            </ButtonLink>
          </div>
        </Card>
      </section>
    </div>
  );
}
