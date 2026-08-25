import Link from "next/link";
import { Logo } from "./Logo";

const COLUMNS: Array<{ title: string; links: Array<{ href: string; label: string }> }> = [
  {
    title: "Grading",
    links: [
      { href: "/grade", label: "AI Card Grading" },
      { href: "/grade/pokemon", label: "Pokémon Grading" },
      { href: "/grade/sports", label: "Sports Card Grading" },
      { href: "/grade/magic", label: "MTG Grading" },
      { href: "/grade/yugioh", label: "Yu-Gi-Oh! Grading" },
      { href: "/grade/onepiece", label: "One Piece Grading" },
      { href: "/grade/lorcana", label: "Lorcana Grading" },
      { href: "/how-it-works", label: "How It Works" },
    ],
  },
  {
    title: "Marketplace",
    links: [
      { href: "/marketplace", label: "Buy Graded Cards" },
      { href: "/sell-trading-cards", label: "Sell Trading Cards" },
      { href: "/grades", label: "Graded Card Gallery" },
      { href: "/search", label: "Search" },
    ],
  },
  {
    title: "Product",
    links: [
      { href: "/pricing", label: "Pricing" },
      { href: "/dashboard", label: "Dashboard" },
      { href: "/dashboard/alerts", label: "Price Alerts" },
      { href: "/help-centre", label: "Help Centre" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/blog", label: "Blog" },
      { href: "/contact", label: "Contact Us" },
      { href: "#", label: "Terms of Service" },
      { href: "#", label: "Privacy Policy" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-ink-700/50 bg-ink-900">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-xs leading-5 text-slate-500">
              AI-powered grading for Pokémon, Magic: The Gathering, Yu-Gi-Oh!,
              sports cards, One Piece and Disney Lorcana — plus a marketplace to
              buy and sell graded cards with escrow protection.
            </p>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {col.title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-xs text-slate-500 transition-colors hover:text-brand-300"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-ink-700/50 pt-6 text-[11px] text-slate-600 sm:flex-row">
          <p>© 2026 TCGrader clone — unofficial rebuild for development purposes.</p>
          <p>Not affiliated with PSA, BGS, CGC or any card publisher.</p>
        </div>
      </div>
    </footer>
  );
}
