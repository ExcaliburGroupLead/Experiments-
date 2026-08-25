import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Mail,
  Newspaper,
  PenLine,
  Sparkles,
  Tag,
} from "lucide-react";
import { SITE_STATS } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { Badge, Button, ButtonLink, Card, Input, SectionHeading, Stat } from "@/components/ui";
import { BLOG_POSTS, type BlogPost } from "./posts";

export const metadata: Metadata = {
  title: "TCGrader Blog",
  description:
    "Guides, benchmarks and product news from the TCGrader team — AI card grading explained, grading cost comparisons and marketplace updates.",
};

const CATEGORY_TONES: Record<BlogPost["category"], "brand" | "mint" | "gold" | "violet"> = {
  Guides: "brand",
  Grading: "gold",
  "Product News": "mint",
  Industry: "violet",
};

function PostArt({
  post,
  className,
  large,
}: {
  post: BlogPost;
  className?: string;
  large?: boolean;
}) {
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${className ?? ""}`}
      style={{
        background: `linear-gradient(150deg, hsl(${post.hue} 50% 20%) 0%, hsl(${(post.hue + 45) % 360} 60% 10%) 100%)`,
      }}
    >
      <div
        className="absolute inset-0 opacity-40"
        style={{
          background: `radial-gradient(70% 90% at 30% 20%, hsl(${post.hue} 85% 55% / 0.45) 0%, transparent 65%)`,
        }}
      />
      <div
        className="absolute -bottom-10 -right-6 h-40 w-40 rounded-full border border-white/10"
        aria-hidden
      />
      <div
        className="absolute -bottom-16 -right-12 h-56 w-56 rounded-full border border-white/5"
        aria-hidden
      />
      <Newspaper
        size={large ? 56 : 40}
        className="relative text-white/25"
        aria-hidden
      />
      <span className="absolute left-3 top-3">
        <Badge tone={CATEGORY_TONES[post.category]}>{post.category}</Badge>
      </span>
    </div>
  );
}

function PostCard({ post }: { post: BlogPost }) {
  return (
    <Link href={`/blog/${post.slug}`} className="group block h-full">
      <Card className="flex h-full flex-col overflow-hidden transition-colors group-hover:border-brand-500/50">
        <PostArt post={post} className="aspect-[16/8] w-full" />
        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
            <span className="inline-flex items-center gap-1">
              <CalendarDays size={12} /> {shortDate(post.date)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock size={12} /> {post.readMins} min read
            </span>
          </div>
          <h3 className="mt-2 text-lg font-bold leading-snug text-white group-hover:text-brand-300">
            {post.title}
          </h3>
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-400">
            {post.excerpt}
          </p>
          <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-bold text-brand-400">
            Read article <ArrowRight size={13} />
          </span>
        </div>
      </Card>
    </Link>
  );
}

export default function BlogIndexPage() {
  const featured = BLOG_POSTS[0];
  const rest = BLOG_POSTS.slice(1);
  const categories = [...new Set(BLOG_POSTS.map((p) => p.category))].map(
    (category) => ({
      category,
      count: BLOG_POSTS.filter((p) => p.category === category).length,
    })
  );

  return (
    <div>
      {/* Hero */}
      <section className="bg-hero-glow">
        <div className="mx-auto max-w-7xl px-4 pb-12 pt-16 sm:px-6">
          <div className="max-w-2xl">
            <Badge tone="brand" className="mb-4">
              <PenLine size={12} /> TCGrader Blog
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Grading intelligence for collectors
            </h1>
            <p className="mt-4 text-sm leading-7 text-slate-400 sm:text-base">
              Guides, accuracy benchmarks and product news from the team behind
              {" "}
              {SITE_STATS.cardsGraded} AI-graded cards. How the models work,
              what grading really costs, and where the hobby goes next.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Tag size={13} /> Topics
              </span>
              {categories.map(({ category, count }) => (
                <Badge key={category} tone={CATEGORY_TONES[category]}>
                  {category} · {count}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Featured post */}
      {featured && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <Link href={`/blog/${featured.slug}`} className="group block">
            <Card className="grid overflow-hidden transition-colors group-hover:border-brand-500/50 lg:grid-cols-[1.1fr_1fr]">
              <PostArt
                post={featured}
                large
                className="min-h-[220px] lg:min-h-[320px]"
              />
              <div className="flex flex-col p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-3">
                  <Badge tone="gold">
                    <Sparkles size={12} /> Featured
                  </Badge>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                    <CalendarDays size={12} /> {shortDate(featured.date)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                    <Clock size={12} /> {featured.readMins} min read
                  </span>
                </div>
                <h2 className="mt-3 text-2xl font-extrabold leading-tight text-white group-hover:text-brand-300 sm:text-3xl">
                  {featured.title}
                </h2>
                <p className="mt-3 text-sm leading-7 text-slate-400">
                  {featured.excerpt}
                </p>
                <ul className="mt-4 space-y-1.5">
                  {featured.takeaways.slice(0, 2).map((t) => (
                    <li
                      key={t}
                      className="flex items-start gap-2 text-xs leading-5 text-slate-300"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                      {t}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex items-center gap-2 pt-6 text-sm font-bold text-brand-400">
                  Read the full guide <ArrowRight size={15} />
                </div>
              </div>
            </Card>
          </Link>
        </section>
      )}

      {/* Latest posts */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            eyebrow="Latest"
            title="From the grading desk"
            subtitle="Everything we publish is written by the team building the models — no filler, no reheated press releases."
          />
          <Badge tone="neutral">{BLOG_POSTS.length} articles</Badge>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {rest.map((post) => (
            <PostCard key={post.slug} post={post} />
          ))}
        </div>
      </section>

      {/* Numbers behind the posts */}
      <section className="border-y border-ink-700/60 bg-ink-900/60">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <SectionHeading
            eyebrow="By the numbers"
            title="The data behind every article"
            subtitle="When we quote a statistic on this blog, it comes from the live platform — not a brochure."
            center
          />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Cards graded"
              value={SITE_STATS.cardsGraded}
              sub="Across six supported games"
            />
            <Stat
              label="Average grade"
              value={SITE_STATS.averageGrade}
              sub={`Only ${SITE_STATS.gemMintRate} reach gem mint`}
            />
            <Stat
              label="Within 1 point of PSA"
              value={`>${SITE_STATS.psaWithinOnePoint}`}
              sub={`Exact match ~${SITE_STATS.psaExactMatch}`}
              tone="mint"
            />
            <Stat
              label="Daily active collectors"
              value={SITE_STATS.dailyCollectors}
              sub="Browsing grades & listings"
            />
          </div>
        </div>
      </section>

      {/* Newsletter + CTA */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="flex flex-col p-6 sm:p-8">
            <Badge tone="violet" className="mb-3 self-start">
              <Mail size={12} /> Newsletter
            </Badge>
            <h2 className="text-xl font-extrabold text-white">
              New articles, straight to your inbox
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              One email when we publish — grading guides, accuracy benchmarks
              and marketplace news. No spam, unsubscribe any time.
            </p>
            <form className="mt-5 flex flex-col gap-2 sm:flex-row">
              <Input
                type="email"
                name="email"
                placeholder="you@example.com"
                aria-label="Email address"
                className="sm:flex-1"
              />
              <Button type="submit" variant="primary">
                Subscribe
              </Button>
            </form>
            <p className="mt-3 text-[11px] text-slate-500">
              Joined by collectors from {SITE_STATS.dailyCollectors} daily
              actives on the platform.
            </p>
          </Card>
          <Card className="relative flex flex-col overflow-hidden p-6 sm:p-8">
            <div className="absolute inset-0 bg-brand-gradient opacity-10" aria-hidden />
            <Badge tone="brand" className="mb-3 self-start">
              <Sparkles size={12} /> Put it into practice
            </Badge>
            <h2 className="relative text-xl font-extrabold text-white">
              Read enough — grade a card
            </h2>
            <p className="relative mt-2 text-sm leading-6 text-slate-400">
              Every new account includes 1 free grade credit. Photograph both
              sides of a card and get your grade, four sub-grades and PSA
              probability estimates in about {SITE_STATS.gradeTimeSeconds}{" "}
              seconds. Further credits from £0.99.
            </p>
            <div className="relative mt-auto flex flex-wrap gap-3 pt-6">
              <ButtonLink href="/grade" variant="gradient">
                Grade your first card free <ArrowRight size={15} />
              </ButtonLink>
              <ButtonLink href="/how-it-works" variant="secondary">
                How it works
              </ButtonLink>
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
