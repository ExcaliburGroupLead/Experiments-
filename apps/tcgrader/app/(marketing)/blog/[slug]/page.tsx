import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Newspaper,
  PenLine,
  Sparkles,
  Tag,
} from "lucide-react";
import { SITE_STATS } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { Badge, ButtonLink, Card } from "@/components/ui";
import { BLOG_POSTS, type BlogPost } from "../posts";

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  if (!post) return { title: "TCGrader Blog" };
  return { title: post.title, description: post.excerpt };
}

const CATEGORY_TONES: Record<BlogPost["category"], "brand" | "mint" | "gold" | "violet"> = {
  Guides: "brand",
  Grading: "gold",
  "Product News": "mint",
  Industry: "violet",
};

function BannerArt({ post }: { post: BlogPost }) {
  return (
    <div
      className="relative flex aspect-[21/8] w-full items-center justify-center overflow-hidden rounded-2xl border border-ink-700/60"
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
      <div className="absolute -bottom-14 -right-8 h-52 w-52 rounded-full border border-white/10" aria-hidden />
      <div className="absolute -bottom-24 -right-16 h-72 w-72 rounded-full border border-white/5" aria-hidden />
      <div className="absolute -left-10 -top-10 h-40 w-40 rounded-full border border-white/5" aria-hidden />
      <Newspaper size={64} className="relative text-white/25" aria-hidden />
    </div>
  );
}

function RelatedPostCard({ post }: { post: BlogPost }) {
  return (
    <Link href={`/blog/${post.slug}`} className="group block h-full">
      <Card className="flex h-full flex-col p-5 transition-colors group-hover:border-brand-500/50">
        <div className="flex items-center gap-3">
          <Badge tone={CATEGORY_TONES[post.category]}>{post.category}</Badge>
          <span className="text-[11px] text-slate-500">{shortDate(post.date)}</span>
        </div>
        <h3 className="mt-3 text-sm font-bold leading-snug text-white group-hover:text-brand-300">
          {post.title}
        </h3>
        <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-400">
          {post.excerpt}
        </p>
        <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-bold text-brand-400">
          Read article <ArrowRight size={12} />
        </span>
      </Card>
    </Link>
  );
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  if (!post) notFound();

  const related = BLOG_POSTS.filter((p) => p.slug !== post.slug).slice(0, 3);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link
        href="/blog"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
      >
        <ArrowLeft size={14} /> Back to the blog
      </Link>

      {/* Header */}
      <header className="mt-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={CATEGORY_TONES[post.category]}>{post.category}</Badge>
          {post.tags.map((tag) => (
            <Badge key={tag} tone="neutral">
              <Tag size={10} /> {tag}
            </Badge>
          ))}
        </div>
        <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
          {post.title}
        </h1>
        <p className="mt-3 text-sm leading-7 text-slate-400 sm:text-base">
          {post.excerpt}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
          <span className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-brand-500/30 bg-brand-500/15 text-brand-300">
              <PenLine size={14} />
            </span>
            <span>
              <span className="block font-bold text-white">TCGrader Team</span>
              <span className="block text-[11px] text-slate-500">
                Grading &amp; research
              </span>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays size={13} /> {shortDate(post.date)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock size={13} /> {post.readMins} min read
          </span>
        </div>
      </header>

      <div className="mt-8">
        <BannerArt post={post} />
      </div>

      {/* In brief */}
      <Card className="mt-8 p-6">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-brand-400">
          In brief
        </h2>
        <ul className="mt-3 space-y-2.5">
          {post.takeaways.map((t) => (
            <li key={t} className="flex items-start gap-2.5 text-sm leading-6 text-slate-300">
              <CheckCircle2 size={16} className="mt-1 shrink-0 text-mint" />
              {t}
            </li>
          ))}
        </ul>
      </Card>

      {/* Body */}
      <article className="mt-10">
        {post.sections.map((section, i) => (
          <section key={section.heading ?? `intro-${i}`} className={i === 0 ? "" : "mt-10"}>
            {section.heading && (
              <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                {section.heading}
              </h2>
            )}
            {section.paragraphs.map((paragraph) => (
              <p
                key={paragraph.slice(0, 48)}
                className="mt-4 text-[15px] leading-8 text-slate-300"
              >
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </article>

      {/* Inline stat band */}
      <div className="mt-12 grid gap-px overflow-hidden rounded-xl border border-ink-700/60 bg-ink-700/60 sm:grid-cols-3">
        {[
          { value: SITE_STATS.cardsGraded, label: "cards graded so far" },
          {
            value: `~${SITE_STATS.gradeTimeSeconds}s`,
            label: "from photos to full report",
          },
          {
            value: `>${SITE_STATS.psaWithinOnePoint}`,
            label: "within 1 point of PSA",
          },
        ].map((s) => (
          <div key={s.label} className="bg-ink-900 px-5 py-4 text-center">
            <p className="text-xl font-extrabold text-white">{s.value}</p>
            <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-slate-500">
              {s.label}
            </p>
          </div>
        ))}
      </div>

      {/* Author + CTA */}
      <Card className="relative mt-8 overflow-hidden p-6 sm:p-8">
        <div className="absolute inset-0 bg-brand-gradient opacity-10" aria-hidden />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-brand-500/30 bg-brand-500/15 text-brand-300">
              <PenLine size={20} />
            </span>
            <div>
              <p className="text-sm font-bold text-white">
                Written by the TCGrader Team
              </p>
              <p className="mt-1 max-w-md text-xs leading-5 text-slate-400">
                The engineers and collectors behind the grading models. Every
                new account includes 1 free grade credit — further credits from
                £0.99.
              </p>
            </div>
          </div>
          <ButtonLink href="/grade" variant="gradient" className="shrink-0">
            <Sparkles size={15} /> Grade a card free
          </ButtonLink>
        </div>
      </Card>

      {/* Related posts */}
      <footer className="mt-14 border-t border-ink-700/60 pt-10">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-400">
              Keep reading
            </p>
            <h2 className="mt-2 text-xl font-extrabold text-white">
              Related from the blog
            </h2>
          </div>
          <Link
            href="/blog"
            className="inline-flex items-center gap-1 text-xs font-bold text-brand-400 hover:text-brand-300"
          >
            All articles <ArrowRight size={13} />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {related.map((p) => (
            <RelatedPostCard key={p.slug} post={p} />
          ))}
        </div>
      </footer>
    </div>
  );
}
