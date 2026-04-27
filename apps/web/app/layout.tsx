import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Palm — Read what your hand has been trying to tell you",
  description:
    "Snap a photo of your palm. Get a beautiful AI palm reading. Share it with your bf, gf, or best friend.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "https://palm.app",
  ),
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
