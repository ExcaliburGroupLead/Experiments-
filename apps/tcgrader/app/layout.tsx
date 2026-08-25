import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "TCGrader — AI Card Grading & Marketplace (Clone)",
    template: "%s | TCGrader (Clone)",
  },
  description:
    "Grade Pokémon, MTG, Yu-Gi-Oh!, sports, One Piece and Lorcana cards instantly with AI. Track your collection, set price alerts, and buy & sell graded cards.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
