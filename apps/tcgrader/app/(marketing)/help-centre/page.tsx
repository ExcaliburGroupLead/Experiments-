import type { Metadata } from "next";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BookOpen,
  Clock,
  CreditCard,
  Library,
  LifeBuoy,
  Mail,
  MessageCircle,
  ScanSearch,
  Search,
  Sparkles,
  Store,
} from "lucide-react";
import {
  FAQS,
  HELP_ARTICLES,
  POPULAR_HELP_TOPICS,
  SITE_STATS,
} from "@/lib/data";
import { ButtonLink, Card, SectionHeading, Stat } from "@/components/ui";
import type { HelpArticle } from "@/lib/types";

export const metadata: Metadata = {
  title: "Help Centre - Support & Guides",
  description:
    "Guides and answers for AI card grading, collection tracking, the marketplace, subscriptions and troubleshooting — plus how to reach the TCGrader support team.",
};

interface HelpCategory {
  id: string;
  name: string;
  icon: LucideIcon;
  blurb: string;
}

const CATEGORIES: HelpCategory[] = [
  {
    id: "grading",
    name: "Grading",
    icon: ScanSearch,
    blurb:
      "Photograph, upload and grade any card in about 30 seconds — plus how the four sub-grades and PSA estimates work.",
  },
  {
    id: "collection",
    name: "Collection",
    icon: Library,
    blurb:
      "Track Master Sets, watch your portfolio value over time and export PDF certificates for any card you own.",
  },
  {
    id: "marketplace",
    name: "Marketplace",
    icon: Store,
    blurb:
      "Listing graded cards, fees by plan, escrow-protected payments and shipping slabs safely worldwide.",
  },
  {
    id: "subscriptions",
    name: "Subscriptions",
    icon: CreditCard,
    blurb:
      "Grade credits, plan changes and notifications. Every new account starts with 1 free credit; top-ups from £0.99.",
  },
  {
    id: "troubleshooting",
    name: "Troubleshooting",
    icon: LifeBuoy,
    blurb:
      "Account management, API keys for Dealer accounts, and the fastest ways to reach a human when you're stuck.",
  },
];

function articlesFor(category: HelpCategory): HelpArticle[] {
  return HELP_ARTICLES.filter((a) => a.category === category.name);
}

function topicHref(topic: string): string {
  const article = HELP_ARTICLES.find(
    (a) => a.title.toLowerCase() === topic.toLowerCase()
  );
  if (!article) return "#";
  const category = CATEGORIES.find((c) => c.name === article.category);
  return category ? `#${category.id}` : "#";
}

function ArticleCard({
  article,
  categoryId,
}: {
  article: HelpArticle;
  categoryId: string;
}) {
  return (
    <Link href={`#${categoryId}`} className="group block h-full">
      <Card className="flex h-full flex-col p-5 transition-colors group-hover:border-brand-500/50">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 rounded-lg border border-ink-700 bg-ink-900 p-2 text-brand-400">
            <BookOpen size={15} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white group-hover:text-brand-300">
              {article.title}
            </h3>
            <p className="mt-1.5 text-xs leading-5 text-slate-400">
              {article.summary}
            </p>
          </div>
        </div>
        <span className="mt-auto flex items-center gap-1 pt-4 text-[11px] font-semibold text-brand-400">
          Read guide
          <ArrowRight
            size={12}
            className="transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </Card>
    </Link>
  );
}

export default function HelpCentrePage() {
  return (
    <div>
      {/* Hero + search */}
      <section className="bg-hero-glow">
        <div className="mx-auto max-w-7xl px-4 pb-12 pt-16 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-400">
              Help Centre
            </p>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              How can we help?
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              Guides for grading, collection tracking, buying and selling —
              written by the team behind {SITE_STATS.cardsGraded} AI grades.
            </p>

            {/* Decorative search */}
            <div className="relative mx-auto mt-7 max-w-xl">
              <Search
                size={18}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                type="text"
                placeholder="Search guides — try “cancel subscription” or “photo tips”…"
                className="w-full rounded-xl border border-ink-700 bg-ink-900/80 py-3.5 pl-11 pr-4 text-sm text-slate-100 shadow-card placeholder:text-slate-500 focus:border-brand-500 focus:outline-none"
                aria-label="Search help guides"
              />
              <kbd className="pointer-events-none absolute right-3.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-ink-700 bg-ink-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 sm:block">
                ⌘K
              </kbd>
            </div>

            {/* Popular topics */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Popular:
              </span>
              {POPULAR_HELP_TOPICS.map((topic) => (
                <Link
                  key={topic}
                  href={topicHref(topic)}
                  className="rounded-full border border-ink-700 bg-ink-850 px-3 py-1 text-xs font-semibold text-slate-300 transition-colors hover:border-brand-500/50 hover:text-white"
                >
                  {topic}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        {/* Trust stats */}
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat
            label="Cards graded"
            value={SITE_STATS.cardsGraded}
            sub={`Average grade ${SITE_STATS.averageGrade} — only ${SITE_STATS.gemMintRate} reach gem mint`}
          />
          <Stat
            label="Grade turnaround"
            value={`~${SITE_STATS.gradeTimeSeconds} seconds`}
            sub="Front and back photos in, full report out"
            tone="mint"
          />
          <Stat
            label="PSA agreement"
            value={`>${SITE_STATS.psaWithinOnePoint}`}
            sub={`Within 1 point of PSA — exact match ~${SITE_STATS.psaExactMatch}`}
          />
          <Stat
            label="Active collectors"
            value={SITE_STATS.dailyCollectors}
            sub="Browsing the marketplace every day"
          />
        </section>

        {/* Category quick nav */}
        <section className="mt-12">
          <SectionHeading
            eyebrow="Browse by topic"
            title="Pick a category"
            subtitle="Five categories cover everything from your first free grade credit to Dealer API keys."
          />
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const count = articlesFor(cat).length;
              return (
                <Link key={cat.id} href={`#${cat.id}`} className="group block">
                  <Card className="flex h-full flex-col items-start p-5 transition-colors group-hover:border-brand-500/50">
                    <div className="rounded-lg border border-ink-700 bg-ink-900 p-2.5 text-brand-400">
                      <Icon size={18} />
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-white">
                      {cat.name}
                    </h3>
                    <p className="mt-1 text-[11px] font-semibold text-slate-500">
                      {count} {count === 1 ? "guide" : "guides"}
                    </p>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Category sections */}
        <div className="mt-4 space-y-14">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const articles = articlesFor(cat);
            return (
              <section key={cat.id} id={cat.id} className="scroll-mt-24 pt-10">
                <div className="flex items-start gap-4">
                  <div className="rounded-xl border border-ink-700 bg-ink-850 p-3 text-brand-400">
                    <Icon size={22} />
                  </div>
                  <div className="max-w-2xl">
                    <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                      {cat.name}
                    </h2>
                    <p className="mt-1.5 text-sm leading-6 text-slate-400">
                      {cat.blurb}
                    </p>
                  </div>
                </div>
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {articles.map((article) => (
                    <ArticleCard
                      key={article.slug}
                      article={article}
                      categoryId={cat.id}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {/* Quick answers */}
        <section className="mt-20">
          <SectionHeading
            eyebrow="Quick answers"
            title="Frequently asked questions"
            subtitle="Short answers to the questions collectors ask most — before you even reach the inbox."
            center
          />
          <div className="mx-auto mt-8 max-w-3xl space-y-3">
            {FAQS.map((faq) => (
              <details
                key={faq.q}
                className="group rounded-xl border border-ink-700/60 bg-ink-850 shadow-card"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-bold text-white [&::-webkit-details-marker]:hidden">
                  {faq.q}
                  <Sparkles
                    size={14}
                    className="shrink-0 text-slate-500 transition-colors group-open:text-brand-400"
                  />
                </summary>
                <p className="px-5 pb-5 text-sm leading-6 text-slate-400">
                  {faq.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Contact strip */}
        <section className="mt-20">
          <Card className="overflow-hidden">
            <div className="bg-hero-glow p-8 sm:p-10">
              <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-400">
                    Still stuck?
                  </p>
                  <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    Talk to a human
                  </h2>
                  <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
                    Our support team answers every message — within 24 hours,
                    and typically under 4 during business hours.
                  </p>
                  <div className="mt-6 grid gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border border-ink-700/60 bg-ink-900/70 p-4">
                      <Mail size={16} className="text-brand-400" />
                      <p className="mt-2 text-xs font-bold text-white">
                        General support
                      </p>
                      <a
                        href="mailto:support@tcgrader.com"
                        className="mt-0.5 block break-all text-xs font-semibold text-brand-300 hover:text-brand-400"
                      >
                        support@tcgrader.com
                      </a>
                      <p className="mt-1.5 text-[11px] leading-4 text-slate-500">
                        Grading, marketplace and account questions.
                      </p>
                    </div>
                    <div className="rounded-xl border border-ink-700/60 bg-ink-900/70 p-4">
                      <CreditCard size={16} className="text-accent-400" />
                      <p className="mt-2 text-xs font-bold text-white">
                        Subscription issues
                      </p>
                      <a
                        href="mailto:hello@tcgrader.com"
                        className="mt-0.5 block break-all text-xs font-semibold text-brand-300 hover:text-brand-400"
                      >
                        hello@tcgrader.com
                      </a>
                      <p className="mt-1.5 text-[11px] leading-4 text-slate-500">
                        Billing, plan changes and credit top-ups.
                      </p>
                    </div>
                    <div className="rounded-xl border border-ink-700/60 bg-ink-900/70 p-4">
                      <MessageCircle size={16} className="text-mint" />
                      <p className="mt-2 text-xs font-bold text-white">
                        Real-time chat
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-slate-300">
                        In-app, from your dashboard
                      </p>
                      <p className="mt-1.5 text-[11px] leading-4 text-slate-500">
                        Fastest during business hours.
                      </p>
                    </div>
                  </div>
                  <p className="mt-5 flex items-center gap-1.5 text-xs text-slate-500">
                    <Clock size={13} />
                    Business hours: Monday–Friday, 9AM–6PM EST
                  </p>
                </div>
                <div className="flex flex-col gap-3 lg:w-52">
                  <ButtonLink href="/contact" variant="gradient" size="lg">
                    Contact us
                  </ButtonLink>
                  <ButtonLink href="/grade" variant="secondary" size="lg">
                    Grade a card
                  </ButtonLink>
                </div>
              </div>
            </div>
          </Card>
        </section>
      </div>
    </div>
  );
}
