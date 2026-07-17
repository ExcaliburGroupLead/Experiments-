"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import {
  Bell,
  ChartNoAxesCombined,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  ScanLine,
  Settings,
  ShieldCheck,
  Store,
  X,
} from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { Badge } from "@/components/ui";

interface SessionUser {
  id: string;
  username: string;
  email: string;
  role: "user" | "admin";
  plan: string;
  credits: number;
}

const SessionContext = createContext<SessionUser | null>(null);
export const useSessionUser = () => useContext(SessionContext);

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/collection", label: "Collection", icon: Library, exact: false },
  { href: "/dashboard/alerts", label: "Alerts", icon: Bell, exact: false, badge: 2 },
  { href: "/dashboard/listings", label: "My Listings", icon: Store, exact: false },
  { href: "/dashboard/analytics", label: "Seller Analytics", icon: ChartNoAxesCombined, exact: false },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, exact: false },
];

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-1 flex-col gap-1 px-3">
      {NAV.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname?.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
              active
                ? "bg-brand-500/15 text-brand-300"
                : "text-slate-400 hover:bg-ink-800 hover:text-white"
            }`}
          >
            <Icon size={17} />
            <span className="flex-1">{item.label}</span>
            {item.badge ? (
              <span className="rounded-full bg-brand-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

function CreditsCard({ user }: { user: SessionUser | null }) {
  return (
    <div className="mx-3 mb-4 rounded-xl border border-ink-700/60 bg-ink-900 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Grade credits
        </span>
        <Badge tone={user?.role === "admin" ? "gold" : "brand"}>
          {user ? (user.role === "admin" ? "Admin" : user.plan) : "Guest"}
        </Badge>
      </div>
      <p className="mt-2 text-2xl font-extrabold text-white">
        {user ? (user.role === "admin" ? "∞" : user.credits) : "—"}
        {user && user.role !== "admin" && (
          <span className="text-sm font-semibold text-slate-500"> / 25</span>
        )}
      </p>
      <p className="mt-0.5 text-[11px] text-slate-500">
        {user ? "Resets 1 Aug 2026" : "Sign in to use credits"}
      </p>
      <Link
        href="/grade#scanner"
        className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-brand-gradient px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
      >
        <ScanLine size={14} />
        Grade a card
      </Link>
    </div>
  );
}

export function DashboardShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user ?? null))
      .catch(() => setUser(null));
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/login");
    router.refresh();
  }

  return (
    <SessionContext.Provider value={user}>
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-ink-700/50 bg-ink-900/60 lg:flex">
        <div className="flex h-16 items-center px-6">
          <Logo />
        </div>
        <div className="flex flex-1 flex-col justify-between overflow-y-auto py-4">
          <SidebarNav />
          <CreditsCard user={user} />
        </div>
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-ink-900 shadow-2xl">
            <div className="flex h-16 items-center justify-between px-5">
              <Logo />
              <button
                className="rounded-lg p-2 text-slate-400 hover:bg-ink-800"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex flex-1 flex-col justify-between overflow-y-auto py-4">
              <SidebarNav onNavigate={() => setOpen(false)} />
              <CreditsCard user={user} />
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-ink-700/50 bg-ink-950/80 px-4 backdrop-blur-lg sm:px-8">
          <div className="flex items-center gap-3">
            <button
              className="rounded-lg p-2 text-slate-300 hover:bg-ink-800 lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="text-base font-extrabold text-white sm:text-lg">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden text-xs text-slate-500 sm:block">{subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {actions}
            {user?.role === "admin" && (
              <Link
                href="/admin"
                className="flex items-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 px-2.5 py-1.5 text-xs font-bold text-gold transition-colors hover:bg-gold/20"
              >
                <ShieldCheck size={14} /> Admin
              </Link>
            )}
            <Link
              href="/dashboard/alerts"
              className="relative rounded-lg p-2 text-slate-400 transition-colors hover:bg-ink-800 hover:text-white"
              aria-label="Alerts"
            >
              <Bell size={18} />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-danger" />
            </Link>
            {user ? (
              <>
                <Link
                  href="/dashboard/settings"
                  className="flex items-center gap-2 rounded-full border border-ink-700 bg-ink-800 py-1 pl-1 pr-3"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-gradient text-xs font-black uppercase text-white">
                    {user.username.slice(0, 1)}
                  </span>
                  <span className="hidden text-xs font-bold text-slate-200 sm:block">
                    {user.username}
                  </span>
                </Link>
                <button
                  onClick={() => void logout()}
                  className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-ink-800 hover:text-danger"
                  aria-label="Log out"
                  title="Log out"
                >
                  <LogOut size={16} />
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="rounded-lg border border-ink-700 bg-ink-800 px-3 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:bg-ink-700"
              >
                Log in
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
      </div>
    </div>
    </SessionContext.Provider>
  );
}
