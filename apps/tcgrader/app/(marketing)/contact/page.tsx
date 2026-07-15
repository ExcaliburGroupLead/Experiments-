import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Clock,
  CreditCard,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { GAMES, POPULAR_HELP_TOPICS, SITE_STATS } from "@/lib/data";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Input,
  SectionHeading,
  Select,
  Stat,
} from "@/components/ui";

export const metadata: Metadata = {
  title: "Contact Us - Support & Help",
  description:
    "Get in touch with the TCGrader support team — grading, marketplace, subscription and account questions answered within 24 hours, typically under 4 during business hours.",
};

const TOPICS = [
  "Grading question",
  "Collection & portfolio",
  "Marketplace — buying",
  "Marketplace — selling",
  "Subscription or billing",
  "API & bulk grading (Dealer)",
  "Account or data request",
  "Something else",
];

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400"
    >
      {children}
    </label>
  );
}

export default function ContactPage() {
  return (
    <div>
      {/* Hero */}
      <section className="bg-hero-glow">
        <div className="mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-400">
              Contact
            </p>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Get in touch
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              Whether it&apos;s a grade you don&apos;t agree with, a
              marketplace order or a billing question — a real person reads
              every message. Responses within 24 hours, typically under 4
              during business hours.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Badge tone="mint">
                <Timer size={12} /> Typical reply under 4 hours
              </Badge>
              <Badge tone="brand">
                <Clock size={12} /> Mon–Fri, 9AM–6PM EST
              </Badge>
              <Badge tone="violet">
                <ShieldCheck size={12} /> Escrow-protected marketplace
              </Badge>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          {/* Contact form (decorative) */}
          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-extrabold text-white">
              Send us a message
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Include your cert ID or order number if you have one — it helps
              us answer faster.
            </p>

            <form className="mt-6 space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="contact-name">Your name</FieldLabel>
                  <Input
                    id="contact-name"
                    name="name"
                    placeholder="e.g. Alex Carter"
                    autoComplete="name"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="contact-email">Email address</FieldLabel>
                  <Input
                    id="contact-email"
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="contact-topic">Topic</FieldLabel>
                <Select id="contact-topic" name="topic" defaultValue="">
                  <option value="" disabled>
                    Choose a topic…
                  </option>
                  {TOPICS.map((topic) => (
                    <option key={topic} value={topic}>
                      {topic}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <FieldLabel htmlFor="contact-message">Message</FieldLabel>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={6}
                  placeholder="Tell us what's happening — the more detail, the better."
                  className="w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[11px] leading-4 text-slate-500">
                  Subscription or billing issue? Email{" "}
                  <a
                    href="mailto:hello@tcgrader.com"
                    className="font-semibold text-brand-300 hover:text-brand-400"
                  >
                    hello@tcgrader.com
                  </a>{" "}
                  directly for the fastest turnaround.
                </p>
                <Button type="button" variant="gradient" size="lg">
                  <Send size={16} /> Send message
                </Button>
              </div>
            </form>
          </Card>

          {/* Channels */}
          <div className="space-y-4">
            <Card className="p-6">
              <div className="flex items-start gap-3">
                <div className="rounded-lg border border-ink-700 bg-ink-900 p-2.5 text-brand-400">
                  <Mail size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    General support
                  </h3>
                  <a
                    href="mailto:support@tcgrader.com"
                    className="mt-0.5 block text-sm font-semibold text-brand-300 hover:text-brand-400"
                  >
                    support@tcgrader.com
                  </a>
                  <p className="mt-1.5 text-xs leading-5 text-slate-400">
                    Grading, marketplace and account questions. Responses
                    within 24 hours — typically under 4 during business hours.
                  </p>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-start gap-3">
                <div className="rounded-lg border border-ink-700 bg-ink-900 p-2.5 text-accent-400">
                  <CreditCard size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Subscription issues
                  </h3>
                  <a
                    href="mailto:hello@tcgrader.com"
                    className="mt-0.5 block text-sm font-semibold text-brand-300 hover:text-brand-400"
                  >
                    hello@tcgrader.com
                  </a>
                  <p className="mt-1.5 text-xs leading-5 text-slate-400">
                    Billing, plan upgrades and downgrades, credit top-ups and
                    cancellations.
                  </p>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-start gap-3">
                <div className="rounded-lg border border-ink-700 bg-ink-900 p-2.5 text-mint">
                  <MessageCircle size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Real-time chat
                  </h3>
                  <p className="mt-0.5 text-sm font-semibold text-slate-300">
                    In-app from your dashboard
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-slate-400">
                    The fastest way to reach us during business hours —
                    Monday–Friday, 9AM–6PM EST.
                  </p>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-start gap-3">
                <div className="rounded-lg border border-ink-700 bg-ink-900 p-2.5 text-gold">
                  <BookOpen size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-white">
                    Answer it yourself
                  </h3>
                  <p className="mt-1.5 text-xs leading-5 text-slate-400">
                    Most questions are already covered in the Help Centre —
                    grading, selling, credits and more.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {POPULAR_HELP_TOPICS.map((topic) => (
                      <Link
                        key={topic}
                        href="/help-centre"
                        className="rounded-full border border-ink-700 bg-ink-900 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300 transition-colors hover:border-brand-500/50 hover:text-white"
                      >
                        {topic}
                      </Link>
                    ))}
                  </div>
                  <Link
                    href="/help-centre"
                    className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-400 hover:text-brand-300"
                  >
                    Browse the Help Centre <ArrowRight size={12} />
                  </Link>
                </div>
              </div>
            </Card>
          </div>
        </div>

        {/* Trust stats */}
        <section className="mt-16">
          <SectionHeading
            eyebrow="Why collectors trust us"
            title="Support backed by real numbers"
            subtitle="You're not writing into the void — the same team that built the grader answers the inbox."
          />
          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat
              label="Cards graded"
              value={SITE_STATS.cardsGraded}
              sub={`In ~${SITE_STATS.gradeTimeSeconds} seconds per card`}
            />
            <Stat
              label="Average grade"
              value={SITE_STATS.averageGrade}
              sub={`Only ${SITE_STATS.gemMintRate} reach gem mint`}
            />
            <Stat
              label="PSA agreement"
              value={`>${SITE_STATS.psaWithinOnePoint}`}
              sub={`Within 1 point — exact match ~${SITE_STATS.psaExactMatch}`}
              tone="mint"
            />
            <Stat
              label="Daily collectors"
              value={SITE_STATS.dailyCollectors}
              sub="Browsing the marketplace every day"
            />
          </div>
        </section>

        {/* Supported games + CTA */}
        <section className="mt-12">
          <Card className="overflow-hidden">
            <div className="bg-hero-glow p-8 sm:p-10">
              <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                    New here? Your first grade is free
                  </h2>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
                    Every new account gets 1 free credit, with top-ups from
                    £0.99. We grade all the games you collect:
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {GAMES.map((game) => (
                      <Badge key={game.slug} tone="neutral">
                        {game.emoji} {game.name}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-3 lg:w-52">
                  <ButtonLink href="/sign-up" variant="gradient" size="lg">
                    Grade your first card
                  </ButtonLink>
                  <ButtonLink href="/help-centre" variant="secondary" size="lg">
                    Visit Help Centre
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
