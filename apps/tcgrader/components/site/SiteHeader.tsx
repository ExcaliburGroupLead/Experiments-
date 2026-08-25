"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, Search, X } from "lucide-react";
import { Logo } from "./Logo";
import { ButtonLink } from "@/components/ui";

const NAV = [
  { href: "/grade", label: "Grade" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/grades", label: "Gallery" },
  { href: "/pricing", label: "Pricing" },
  { href: "/help-centre", label: "Help Centre" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-ink-700/50 bg-ink-950/80 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex">
            {NAV.map((item) => {
              const active = pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-ink-800 text-white"
                      : "text-slate-400 hover:bg-ink-800/60 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/search"
            className="flex items-center gap-2 rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-slate-500 transition-colors hover:border-ink-700 hover:text-slate-300"
          >
            <Search size={14} />
            <span>Search cards…</span>
          </Link>
          <ButtonLink href="/login" variant="ghost" size="md">
            Log in
          </ButtonLink>
          <ButtonLink href="/sign-up" variant="gradient" size="md">
            Grade a card free
          </ButtonLink>
        </div>

        <button
          className="rounded-lg p-2 text-slate-300 hover:bg-ink-800 lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {open && (
        <nav className="border-t border-ink-700/50 bg-ink-900 px-4 py-3 lg:hidden">
          {[...NAV, { href: "/search", label: "Search" }].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-300 hover:bg-ink-800 hover:text-white"
            >
              {item.label}
            </Link>
          ))}
          <div className="mt-3 flex gap-2 border-t border-ink-700/50 pt-3">
            <ButtonLink href="/login" variant="secondary" size="md" className="flex-1">
              Log in
            </ButtonLink>
            <ButtonLink href="/sign-up" variant="gradient" size="md" className="flex-1">
              Sign up free
            </ButtonLink>
          </div>
        </nav>
      )}
    </header>
  );
}
