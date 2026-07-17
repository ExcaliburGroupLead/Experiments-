"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Infinity as InfinityIcon,
  KeyRound,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { Scanner } from "@/components/Scanner";
import { Badge, Button, ButtonLink, Card, Stat } from "@/components/ui";
import { relativeTime, shortDate } from "@/lib/format";

interface Me {
  id: string;
  username: string;
  email: string;
  role: "user" | "admin";
  plan: string;
  credits: number;
}

interface Overview {
  users: Array<{
    id: string;
    username: string;
    email: string;
    role: string;
    plan: string;
    credits: number;
    createdAt: string;
  }>;
  grades: Array<{
    id: string;
    username: string;
    game: string;
    cardName: string;
    overallGrade: number;
    gradeLabel: string;
    mode: "ai" | "demo";
    createdAt: string;
  }>;
  totals: { users: number; grades: number; aiGrades: number; activeSessions: number };
  aiConfigured: boolean;
}

export default function AdminPage() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [overview, setOverview] = useState<Overview | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/admin/overview");
    if (res.ok) setOverview(await res.json());
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setMe(d.user ?? null))
      .catch(() => setMe(null));
  }, []);

  useEffect(() => {
    if (me?.role === "admin") void refresh();
  }, [me, refresh]);

  if (me === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
        Checking access…
      </div>
    );
  }

  if (!me || me.role !== "admin") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-hero-glow px-4 text-center">
        <KeyRound size={30} className="text-brand-400" />
        <h1 className="text-xl font-extrabold text-white">Admin access required</h1>
        <p className="max-w-sm text-sm text-slate-400">
          {me
            ? `You are signed in as ${me.username}, which is not an admin account. Sign in with an admin email (set via ADMIN_EMAILS).`
            : "Sign in with an admin account to open the admin console. Accounts created with an email in ADMIN_EMAILS are admins automatically."}
        </p>
        <div className="flex gap-2">
          <ButtonLink href="/login" variant="primary">
            Log in
          </ButtonLink>
          <ButtonLink href="/sign-up" variant="secondary">
            Create account
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-ink-700/50 bg-ink-950/80 px-4 backdrop-blur-lg sm:px-8">
        <div className="flex items-center gap-3">
          <Logo />
          <Badge tone="gold">
            <ShieldCheck size={12} /> Admin console
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => void refresh()}>
            <RefreshCw size={14} /> Refresh
          </Button>
          <ButtonLink href="/dashboard" variant="secondary" size="sm">
            My dashboard
          </ButtonLink>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-8">
        {/* Scanner — unlimited for admins */}
        <section>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <ScanLine size={18} className="text-brand-400" /> Card scanner
            </h2>
            <Badge tone="mint">
              <InfinityIcon size={12} /> Unlimited — admin scans never consume credits
            </Badge>
            {overview && !overview.aiConfigured && (
              <Badge tone="gold">Demo mode — set ANTHROPIC_API_KEY for real AI grading</Badge>
            )}
          </div>
          <Scanner onGraded={() => void refresh()} />
        </section>

        {/* Stats */}
        {overview && (
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Registered users" value={String(overview.totals.users)} />
            <Stat
              label="Grades run"
              value={String(overview.totals.grades)}
              sub={`${overview.totals.aiGrades} real AI grades`}
            />
            <Stat label="Active sessions" value={String(overview.totals.activeSessions)} />
            <Stat
              label="AI engine"
              value={overview.aiConfigured ? "Connected" : "Demo"}
              sub={overview.aiConfigured ? "Claude vision" : "no API key set"}
              tone={overview.aiConfigured ? "mint" : "danger"}
            />
          </section>
        )}

        {/* Users */}
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-extrabold text-white">
            <Users size={18} className="text-brand-400" /> Users
          </h2>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink-700/60 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Credits</th>
                  <th className="px-4 py-3">Joined</th>
                </tr>
              </thead>
              <tbody>
                {overview?.users.map((u) => (
                  <tr key={u.id} className="border-b border-ink-700/40 last:border-0">
                    <td className="px-4 py-3 font-bold text-white">{u.username}</td>
                    <td className="px-4 py-3 text-slate-400">{u.email}</td>
                    <td className="px-4 py-3">
                      <Badge tone={u.role === "admin" ? "gold" : "neutral"}>{u.role}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{u.plan}</td>
                    <td className="px-4 py-3 text-slate-300">
                      {u.role === "admin" ? "∞" : u.credits}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{shortDate(u.createdAt)}</td>
                  </tr>
                ))}
                {overview && overview.users.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                      No users yet — accounts appear here as people sign up.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </section>

        {/* Grade log */}
        <section>
          <h2 className="mb-4 text-lg font-extrabold text-white">Recent grades</h2>
          <Card className="divide-y divide-ink-700/40">
            {overview?.grades.map((g) => (
              <div key={g.id} className="flex items-center gap-4 px-4 py-3">
                <span className="w-10 text-center text-lg font-extrabold text-brand-300">
                  {g.overallGrade}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-white">{g.cardName}</p>
                  <p className="text-[11px] text-slate-500">
                    {g.gradeLabel} · {g.game} · by {g.username}
                  </p>
                </div>
                <Badge tone={g.mode === "ai" ? "mint" : "gold"}>{g.mode}</Badge>
                <span className="text-[11px] text-slate-500">
                  {relativeTime(g.createdAt, new Date().toISOString())}
                </span>
              </div>
            ))}
            {overview && overview.grades.length === 0 && (
              <p className="px-4 py-8 text-center text-xs text-slate-500">
                No grades yet — run the scanner above.
              </p>
            )}
          </Card>
        </section>

        <p className="text-center text-[11px] text-slate-600">
          Admin console ·{" "}
          <Link href="/" className="text-brand-300 hover:text-brand-400">
            back to site
          </Link>
        </p>
      </main>
    </div>
  );
}
