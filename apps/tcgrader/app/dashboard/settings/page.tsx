"use client";

import { useState } from "react";
import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  Copy,
  CreditCard,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  User,
  Webhook,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { PRICING_TIERS } from "@/lib/data";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Input,
  ProgressBar,
  Switch,
} from "@/components/ui";

/* ---------- Local layout helpers (page-specific) ---------- */

function SettingsSection({
  id,
  icon: Icon,
  title,
  description,
  children,
}: {
  id: string;
  icon: ComponentType<{ size?: number | string; className?: string }>;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="grid gap-4 lg:grid-cols-[240px_1fr] lg:gap-8">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-extrabold text-white">
          <Icon size={15} className="text-brand-400" />
          {title}
        </h2>
        <p className="mt-1.5 text-xs leading-5 text-slate-500">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function GatedCard({
  children,
  note,
}: {
  children: ReactNode;
  note: string;
}) {
  return (
    <Card className="relative overflow-hidden p-6">
      <div className="pointer-events-none select-none opacity-40" aria-hidden>
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center bg-ink-950/30 p-4 backdrop-blur-[1px]">
        <div className="max-w-xs rounded-xl border border-gold/30 bg-ink-900 px-5 py-4 text-center shadow-card">
          <Lock size={18} className="mx-auto text-gold" />
          <p className="mt-2 text-sm font-extrabold text-white">
            Dealer plan required
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-400">{note}</p>
          <ButtonLink href="/pricing" size="sm" variant="gradient" className="mt-3">
            <Sparkles size={13} /> Upgrade to Dealer
          </ButtonLink>
        </div>
      </div>
    </Card>
  );
}

/* ---------- Notification preferences ---------- */

type NotifKey =
  | "weeklyPortfolio"
  | "priceAlerts"
  | "marketplace"
  | "gradeComplete"
  | "gradeReminders"
  | "productNews";

const NOTIF_ROWS: Array<{
  key: NotifKey;
  title: string;
  body: string;
  channels: Array<"email" | "push">;
}> = [
  {
    key: "weeklyPortfolio",
    title: "Weekly portfolio update",
    body: "Every Monday morning — your collection value and profit or loss for the week, plus your biggest movers.",
    channels: ["email"],
  },
  {
    key: "priceAlerts",
    title: "Price alert pushes",
    body: "An instant push the moment one of your price alerts fires, so you can act before the market does.",
    channels: ["push"],
  },
  {
    key: "marketplace",
    title: "Marketplace activity",
    body: "When one of your listings sells, or a buyer sends you an offer or a message.",
    channels: ["email", "push"],
  },
  {
    key: "gradeComplete",
    title: "Grading complete",
    body: "As soon as an AI grade finishes processing — usually about 30 seconds after upload.",
    channels: ["push"],
  },
  {
    key: "gradeReminders",
    title: "Reminders to grade new pulls",
    body: "A gentle nudge when you have unused grade credits and recently added ungraded cards.",
    channels: ["email"],
  },
  {
    key: "productNews",
    title: "Product news",
    body: "Occasional updates on new features, newly supported games and grading model improvements.",
    channels: ["email"],
  },
];

const CHANNEL_ICON = { email: Mail, push: Smartphone } as const;
const CHANNEL_LABEL = { email: "Email", push: "Push" } as const;

/* ---------- Webhook events ---------- */

const WEBHOOK_EVENTS = [
  "grade.completed",
  "grade.failed",
  "listing.sold",
  "offer.received",
  "price.alert",
  "fraud.flagged",
] as const;

const WEBHOOK_PRESELECTED = new Set<string>([
  "grade.completed",
  "listing.sold",
  "price.alert",
]);

/* ---------- Page ---------- */

export default function SettingsPage() {
  const [username, setUsername] = useState("parth");
  const [email, setEmail] = useState("parth.k.bhateja@gmail.com");
  const [saved, setSaved] = useState(false);

  const [notifs, setNotifs] = useState<Record<NotifKey, boolean>>({
    weeklyPortfolio: true,
    priceAlerts: true,
    marketplace: true,
    gradeComplete: true,
    gradeReminders: false,
    productNews: false,
  });

  const collector = PRICING_TIERS.find((t) => t.id === "collector");
  const enabledCount = Object.values(notifs).filter(Boolean).length;

  function saveProfile() {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  }

  return (
    <DashboardShell
      title="Settings"
      subtitle="Profile, subscription, notifications and developer tools"
    >
      <div className="mx-auto max-w-5xl space-y-10">
        {/* 1 — Profile */}
        <SettingsSection
          id="profile"
          icon={User}
          title="Profile"
          description="How you appear on marketplace listings, grade reports and in the community."
        >
          <Card className="p-6">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-2xl font-black text-white">
                P
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">parth</p>
                <p className="text-xs text-slate-500">
                  Member since March 2026 · 12 cards graded
                </p>
                <Button variant="ghost" size="sm" className="mt-1.5 -ml-3">
                  Change avatar
                </Button>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Username
                </span>
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Email address
                </span>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </label>
            </div>
            <p className="mt-3 text-[11px] leading-4 text-slate-500">
              Your username appears on public grade reports and marketplace
              listings. Your email is never shown to other collectors.
            </p>
            <div className="mt-5 flex items-center gap-3 border-t border-ink-700/60 pt-5">
              <Button size="sm" onClick={saveProfile}>
                {saved ? (
                  <>
                    <Check size={14} /> Saved
                  </>
                ) : (
                  "Save changes"
                )}
              </Button>
              <Button variant="ghost" size="sm">
                Change password
              </Button>
            </div>
          </Card>
        </SettingsSection>

        {/* 2 — Subscription */}
        <SettingsSection
          id="subscription"
          icon={CreditCard}
          title="Subscription"
          description="Your plan, monthly grade credits and billing. Upgrade or downgrade at any time."
        >
          <Card className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone="brand">Collector</Badge>
                  <Badge tone="neutral">Monthly</Badge>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white">
                  {collector?.monthly ?? "£9.99"}
                  <span className="text-sm font-semibold text-slate-500">
                    /month
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Renews 1 Aug 2026 · Visa ending 4821
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm">
                  Manage plan
                </Button>
                <ButtonLink href="/pricing" variant="primary" size="sm">
                  View pricing
                </ButtonLink>
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-ink-700/60 bg-ink-900 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-slate-400">
                  Grade credits this cycle
                </span>
                <span className="font-extrabold text-white">
                  17 <span className="font-semibold text-slate-500">/ 25</span>
                </span>
              </div>
              <div className="mt-2.5">
                <ProgressBar value={17} max={25} />
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Credits reset on 1 Aug 2026. Need more this month? Top-ups from
                £0.99 per credit, or move up to Pro Seller for 75 grades a month.
              </p>
            </div>

            <div className="mt-4 grid gap-3 text-xs text-slate-400 sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Check size={13} className="shrink-0 text-mint" />
                {collector?.marketplaceFee ?? "Reduced 5% marketplace fee"}
              </div>
              <div className="flex items-center gap-2">
                <Check size={13} className="shrink-0 text-mint" />
                Full grading history &amp; analytics
              </div>
            </div>

            <p className="mt-5 border-t border-ink-700/60 pt-4 text-[11px] leading-4 text-slate-500">
              Cancel at any time — your plan stays active until the end of the
              current billing period and unused credits remain available until
              then. No cancellation fees.
            </p>
          </Card>
        </SettingsSection>

        {/* 3 — Notifications */}
        <SettingsSection
          id="notifications"
          icon={Bell}
          title="Notifications"
          description="All notifications are optional — weekly portfolio updates showing your profit or loss, plus reminders. Adjust everything here."
        >
          <Card className="divide-y divide-ink-700/60">
            <div className="flex items-center justify-between px-6 py-4">
              <p className="text-xs text-slate-400">
                {enabledCount} of {NOTIF_ROWS.length} notifications enabled
              </p>
              <Link
                href="/dashboard/alerts"
                className="text-xs font-semibold text-brand-400 hover:text-brand-300"
              >
                Manage price alerts →
              </Link>
            </div>
            {NOTIF_ROWS.map((row) => (
              <div
                key={row.key}
                className="flex items-start justify-between gap-4 px-6 py-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-white">{row.title}</p>
                    {row.channels.map((ch) => {
                      const ChIcon = CHANNEL_ICON[ch];
                      return (
                        <Badge key={ch} tone="neutral">
                          <ChIcon size={11} /> {CHANNEL_LABEL[ch]}
                        </Badge>
                      );
                    })}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    {row.body}
                  </p>
                </div>
                <Switch
                  checked={notifs[row.key]}
                  onChange={(v) =>
                    setNotifs((prev) => ({ ...prev, [row.key]: v }))
                  }
                  label={row.title}
                />
              </div>
            ))}
          </Card>
        </SettingsSection>

        {/* 4 — Webhooks (Dealer-gated) */}
        <SettingsSection
          id="webhooks"
          icon={Webhook}
          title="Webhooks"
          description="Send grading, marketplace and fraud events straight to your own systems in real time."
        >
          <GatedCard note="Webhook notifications, fraud alerts and bulk grading via API are included with the Dealer plan.">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Endpoint URL
              </span>
              <Input
                placeholder="https://api.yourstore.co.uk/tcgrader/webhook"
                disabled
              />
            </label>
            <p className="mt-2 text-[11px] text-slate-500">
              We POST a signed JSON payload for each subscribed event. Verify
              the signature header before trusting a delivery.
            </p>
            <p className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-500">
              Subscribed events
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {WEBHOOK_EVENTS.map((ev) => {
                const selected = WEBHOOK_PRESELECTED.has(ev);
                return (
                  <span
                    key={ev}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold ${
                      selected
                        ? "border-brand-500/40 bg-brand-500/15 text-brand-300"
                        : "border-ink-700 bg-ink-900 text-slate-500"
                    }`}
                  >
                    {selected && <Check size={11} />}
                    {ev}
                  </span>
                );
              })}
            </div>
            <div className="mt-5 flex gap-2 border-t border-ink-700/60 pt-4">
              <Button size="sm" disabled>
                Save webhook
              </Button>
              <Button variant="secondary" size="sm" disabled>
                Send test event
              </Button>
            </div>
          </GatedCard>
        </SettingsSection>

        {/* 5 — API keys (Dealer-gated) */}
        <SettingsSection
          id="api-keys"
          icon={KeyRound}
          title="API keys"
          description="Authenticate against the REST API for bulk grading, data export and portfolio sync."
        >
          <GatedCard note="Full REST API access and API keys are a Dealer plan feature. Keys shown here are inactive on your current plan.">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-700/60 bg-ink-900 px-4 py-3">
              <div className="min-w-0">
                <p className="font-mono text-sm font-semibold text-slate-200">
                  tcg_live_••••••••••••7f2a
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Live key · created 4 Mar 2026 · last used never
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone="neutral">Inactive</Badge>
                <Button variant="ghost" size="sm" disabled aria-label="Copy API key">
                  <Copy size={13} />
                </Button>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button variant="secondary" size="sm" disabled>
                <RefreshCw size={13} /> Regenerate key
              </Button>
              <p className="text-[11px] text-slate-500">
                Regenerating is available on the Dealer plan. Rotating a key
                immediately invalidates the previous one.
              </p>
            </div>
          </GatedCard>
        </SettingsSection>

        {/* 6 — Danger zone */}
        <SettingsSection
          id="danger"
          icon={ShieldAlert}
          title="Danger zone"
          description="Irreversible actions. Please export anything you want to keep first."
        >
          <Card className="border-danger/30 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 max-w-md">
                <p className="text-sm font-bold text-white">Delete account</p>
                <p className="mt-1 text-xs leading-5 text-slate-400">
                  Permanently removes your account, collection, grade history,
                  listings and personal data. Public cert pages for cards you
                  have sold remain verifiable, with your details removed. This
                  cannot be undone.
                </p>
                <Link
                  href="/help-centre"
                  className="mt-2 inline-block text-xs font-semibold text-brand-400 hover:text-brand-300"
                >
                  Read exactly what gets deleted →
                </Link>
              </div>
              <Button variant="danger" size="sm">
                <Trash2 size={14} /> Delete account
              </Button>
            </div>
          </Card>
        </SettingsSection>
      </div>
    </DashboardShell>
  );
}
