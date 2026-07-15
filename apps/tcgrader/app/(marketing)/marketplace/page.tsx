import type { Metadata } from "next";
import { Suspense } from "react";
import MarketplaceBrowser from "./MarketplaceBrowser";

export const metadata: Metadata = {
  title: "Trading Card Marketplace - Buy & Sell Graded Cards",
  description:
    "Buy and sell AI-graded Pokémon, Magic: The Gathering, Yu-Gi-Oh!, sports, One Piece and Disney Lorcana cards. Escrow payments powered by Stripe, global shipping and scam detection on every order.",
};

export default function MarketplacePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <p className="text-sm text-slate-500">Loading the marketplace…</p>
        </div>
      }
    >
      <MarketplaceBrowser />
    </Suspense>
  );
}
