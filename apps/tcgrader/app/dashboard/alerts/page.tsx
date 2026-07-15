"use client";

import { useMemo, useState } from "react";
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  Mail,
  Plus,
  Smartphone,
  Trash2,
  TrendingDown,
  TrendingUp,
  Webhook,
  Zap,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ALERTS, ALERT_EVENTS, CARDS, gameInfo } from "@/lib/data";
import { gbp, relativeTime } from "@/lib/format";
import type { Alert, AlertChannel, AlertType } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Stat,
  Switch,
} from "@/components/ui";

const TYPE_META: Record<
  AlertType,
  { label: string; tone: "brand" | "mint" | "gold" | "danger" | "violet" | "neutral" }
> = {
  "price-above": { label: "Price above", tone: "mint" },
  "price-below": { label: "Price below", tone: "danger" },
  "price-change": { label: "Price change", tone: "brand" },
  "new-listing": { label: "New listing", tone: "violet" },
  "sold-listing": { label: "Sold listing", tone: "gold" },
  "portfolio-weekly": { label: "Weekly portfolio", tone: "brand" },
  "grade-complete": { label: "Grade complete", tone: "mint" },
  "set-completion": { label: "Set completion", tone: "violet" },
};

const CHANNEL_META: Record<AlertChannel, { label: string; icon: typeof Mail }> = {
  email: { label: "Email", icon: Mail },
  push: { label: "Push", icon: Smartphone },
  webhook: { label: "Webhook", icon: Webhook },
};

const EVENT_TONE: Record<string, string> = {
  price: "bg-brand-500/15 text-brand-300",
  market: "bg-gold/10 text-gold",
  portfolio: "bg-accent-500/15 text-accent-400",
  grading: "bg-mint/10 text-mint",
  system: "bg-ink-800 text-slate-400",
};

function describeAlert(alert: Alert): string {
  switch (alert.type) {
    case "price-above":
      return `Notify when market price rises above ${gbp(alert.threshold ?? 0)}`;
    case "price-below":
      return `Notify when the lowest ask drops below ${gbp(alert.threshold ?? 0)}`;
    case "price-change":
      return `Notify on any move of ±${alert.threshold ?? 0}% in 24h`;
    case "new-listing":
      return "Notify when a new marketplace listing appears";
    case "sold-listing":
      return "Notify when a watched card sells on the marketplace";
    case "portfolio-weekly":
      return "Weekly portfolio update with your profit or loss";
    case "grade-complete":
      return "Notify when an AI grade finishes processing";
    case "set-completion":
      return "Progress updates as your Master Set completion grows";
  }
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>(ALERTS);
  const [events, setEvents] = useState(ALERT_EVENTS);
  const [showCreate, setShowCreate] = useState(false);

  // create-form state
  const [formCard, setFormCard] = useState(CARDS[0]?.id ?? "");
  const [formType, setFormType] = useState<AlertType>("price-below");
  const [formThreshold, setFormThreshold] = useState("500");
  const [formChannels, setFormChannels] = useState<AlertChannel[]>(["push"]);

  const active = alerts.filter((a) => a.enabled).length;
  const unread = events.filter((e) => !e.read).length;
  const firedThisWeek = events.filter(
    (e) => new Date(e.firedAt) >= new Date("2026-07-08T00:00:00Z")
  ).length;

  const cardOptions = useMemo(
    () => CARDS.map((c) => ({ id: c.id, label: `${c.name} · ${c.setName}` })),
    []
  );

  function toggleAlert(id: string) {
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a))
    );
  }

  function deleteAlert(id: string) {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }

  function toggleChannel(ch: AlertChannel) {
    setFormChannels((prev) =>
      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]
    );
  }

  function createAlert() {
    const card = CARDS.find((c) => c.id === formCard);
    const needsCard = formType !== "portfolio-weekly";
    const next: Alert = {
      id: `al-new-${alerts.length + 1}`,
      type: formType,
      cardName: needsCard ? card?.name : undefined,
      setName: needsCard ? card?.setName : undefined,
      game: needsCard ? card?.game : undefined,
      threshold:
        formType === "price-above" ||
        formType === "price-below" ||
        formType === "price-change"
          ? Number(formThreshold) || 0
          : undefined,
      channels: formChannels.length > 0 ? formChannels : ["push"],
      enabled: true,
      createdAt: "2026-07-15T12:00:00Z",
      triggerCount: 0,
    };
    setAlerts((prev) => [next, ...prev]);
    setShowCreate(false);
  }

  function markAllRead() {
    setEvents((prev) => prev.map((e) => ({ ...e, read: true })));
  }

  const isThresholdType =
    formType === "price-above" ||
    formType === "price-below" ||
    formType === "price-change";

  return (
    <DashboardShell
      title="Alerts"
      subtitle="Price alerts, portfolio updates and marketplace notifications"
      actions={
        <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
          <Plus size={14} /> New alert
        </Button>
      }
    >
      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Active alerts" value={String(active)} sub={`${alerts.length} total`} />
        <Stat
          label="Triggered this week"
          value={String(firedThisWeek)}
          sub="+2 vs last week"
          tone="mint"
        />
        <Stat label="Unread notifications" value={String(unread)} sub="across all channels" />
        <Stat label="Channels in use" value="3" sub="email · push · webhook" />
      </div>

      {/* Create alert panel */}
      {showCreate && (
        <Card className="mt-6 p-6">
          <div className="flex items-center gap-2">
            <BellRing size={16} className="text-brand-400" />
            <h2 className="text-sm font-bold text-white">Create a price alert</h2>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                Card
              </label>
              <Select
                value={formCard}
                onChange={(e) => setFormCard(e.target.value)}
                disabled={formType === "portfolio-weekly"}
              >
                {cardOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                Alert type
              </label>
              <Select
                value={formType}
                onChange={(e) => setFormType(e.target.value as AlertType)}
              >
                <option value="price-below">Price drops below…</option>
                <option value="price-above">Price rises above…</option>
                <option value="price-change">Any move of ±X% in 24h</option>
                <option value="new-listing">New listing appears</option>
                <option value="sold-listing">A watched card sells</option>
                <option value="portfolio-weekly">Weekly portfolio update</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                {formType === "price-change" ? "Threshold (%)" : "Threshold (£)"}
              </label>
              <Input
                type="number"
                value={formThreshold}
                onChange={(e) => setFormThreshold(e.target.value)}
                disabled={!isThresholdType}
                placeholder={isThresholdType ? "500" : "—"}
              />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Notify via
              </span>
              {(Object.keys(CHANNEL_META) as AlertChannel[]).map((ch) => {
                const meta = CHANNEL_META[ch];
                const selected = formChannels.includes(ch);
                const gated = ch === "webhook";
                const Icon = meta.icon;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => !gated && toggleChannel(ch)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selected
                        ? "border-brand-500/50 bg-brand-500/15 text-brand-300"
                        : gated
                          ? "cursor-not-allowed border-ink-700 bg-ink-900 text-slate-600"
                          : "border-ink-700 bg-ink-900 text-slate-400 hover:text-white"
                    }`}
                    title={gated ? "Webhook notifications require the Dealer plan" : undefined}
                  >
                    <Icon size={13} />
                    {meta.label}
                    {selected && <Check size={12} />}
                    {gated && (
                      <span className="rounded bg-gold/15 px-1 text-[9px] font-bold text-gold">
                        DEALER
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={createAlert}>
                <Zap size={14} /> Create alert
              </Button>
            </div>
          </div>
        </Card>
      )}

      <div className="mt-8 grid gap-8 xl:grid-cols-[1.5fr_1fr]">
        {/* Alert list */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
              Your alerts
            </h2>
            <span className="text-xs text-slate-500">
              {active} of {alerts.length} enabled
            </span>
          </div>
          {alerts.length === 0 ? (
            <EmptyState
              icon={<Bell size={28} />}
              title="No alerts yet"
              body="Create an alert to get notified when card prices move, listings appear or your portfolio changes."
              action={
                <Button size="sm" onClick={() => setShowCreate(true)}>
                  <Plus size={14} /> New alert
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {alerts.map((alert) => {
                const meta = TYPE_META[alert.type];
                return (
                  <Card
                    key={alert.id}
                    className={`flex items-center gap-4 p-4 ${
                      alert.enabled ? "" : "opacity-60"
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                        alert.enabled
                          ? "bg-brand-500/15 text-brand-300"
                          : "bg-ink-800 text-slate-500"
                      }`}
                    >
                      {alert.enabled ? <Bell size={17} /> : <BellOff size={17} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-white">
                          {alert.cardName ?? "Whole portfolio"}
                        </p>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        {alert.game && (
                          <span className="text-xs text-slate-500">
                            {gameInfo(alert.game).emoji} {gameInfo(alert.game).short}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {describeAlert(alert)}
                        {alert.setName ? ` · ${alert.setName}` : ""}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1">
                          {alert.channels.map((ch) => {
                            const Icon = CHANNEL_META[ch].icon;
                            return <Icon key={ch} size={12} className="text-slate-400" />;
                          })}
                          {alert.channels.map((c) => CHANNEL_META[c].label).join(" · ")}
                        </span>
                        {alert.lastTriggeredAt ? (
                          <span>
                            Last triggered {relativeTime(alert.lastTriggeredAt)} ·{" "}
                            {alert.triggerCount}× total
                          </span>
                        ) : (
                          <span>Never triggered</span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <Switch
                        checked={alert.enabled}
                        onChange={() => toggleAlert(alert.id)}
                        label={`Toggle ${alert.cardName ?? "portfolio"} alert`}
                      />
                      <button
                        onClick={() => deleteAlert(alert.id)}
                        className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-danger/10 hover:text-danger"
                        aria-label="Delete alert"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          <Card className="mt-4 flex items-center justify-between gap-4 border-dashed p-4">
            <p className="text-xs text-slate-400">
              Weekly portfolio updates and reminders are adjustable in{" "}
              <a
                href="/dashboard/settings"
                className="font-semibold text-brand-300 hover:text-brand-400"
              >
                Settings
              </a>
              . Webhook notifications are available on the Dealer plan.
            </p>
            <a
              href="/pricing"
              className="shrink-0 text-xs font-bold text-brand-300 hover:text-brand-400"
            >
              Compare plans →
            </a>
          </Card>
        </section>

        {/* Activity feed */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
              Recent activity
            </h2>
            {unread > 0 && (
              <button
                onClick={markAllRead}
                className="text-xs font-semibold text-brand-300 hover:text-brand-400"
              >
                Mark all as read
              </button>
            )}
          </div>
          <Card className="divide-y divide-ink-700/50">
            {events.map((event) => {
              const up = event.title.includes("up") || event.title.includes("crossed");
              return (
                <div key={event.id} className="flex gap-3 p-4">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      EVENT_TONE[event.kind] ?? EVENT_TONE.system
                    }`}
                  >
                    {event.kind === "price" ? (
                      up ? (
                        <TrendingUp size={15} />
                      ) : (
                        <TrendingDown size={15} />
                      )
                    ) : (
                      <Bell size={15} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`text-xs font-bold leading-4 ${
                          event.read ? "text-slate-300" : "text-white"
                        }`}
                      >
                        {event.title}
                      </p>
                      {!event.read && (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-400" />
                      )}
                    </div>
                    <p className="mt-1 text-[11px] leading-4 text-slate-500">
                      {event.detail}
                    </p>
                    <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-600">
                      {relativeTime(event.firedAt)}
                    </p>
                  </div>
                </div>
              );
            })}
          </Card>
        </section>
      </div>
    </DashboardShell>
  );
}
