import Link from "next/link";
import { ANDROID_URL, IOS_URL } from "@/lib/storeUrls";

export default function Home() {
  return (
    <main
      style={{
        maxWidth: 720,
        margin: "0 auto",
        padding: "96px 24px",
        textAlign: "center",
      }}
    >
      <p
        style={{
          color: "var(--gold)",
          letterSpacing: 6,
          textTransform: "uppercase",
          fontSize: 13,
          marginBottom: 16,
        }}
      >
        Palm
      </p>
      <h1
        style={{
          fontFamily: "Georgia, 'Times New Roman', serif",
          fontSize: 56,
          lineHeight: 1.05,
          marginBottom: 24,
        }}
      >
        Read what your hand has been trying to tell you.
      </h1>
      <p
        style={{
          color: "var(--ink-dim)",
          fontSize: 18,
          lineHeight: 1.5,
          marginBottom: 40,
          maxWidth: 520,
          marginInline: "auto",
        }}
      >
        Snap a photo of your palm and receive a beautiful, honest reading. Free
        forever — unlock the rest with a friend.
      </p>
      <div
        style={{
          display: "flex",
          gap: 12,
          justifyContent: "center",
          flexWrap: "wrap",
        }}
      >
        <Link
          href={IOS_URL}
          style={{
            background: "var(--gold)",
            color: "var(--bg)",
            padding: "14px 28px",
            borderRadius: 999,
            fontWeight: 700,
          }}
        >
          Download on iPhone
        </Link>
        <Link
          href={ANDROID_URL}
          style={{
            border: "1px solid var(--gold)",
            color: "var(--gold)",
            padding: "14px 28px",
            borderRadius: 999,
            fontWeight: 700,
          }}
        >
          Download on Android
        </Link>
      </div>
      <p
        style={{
          marginTop: 48,
          color: "#7d6f8a",
          fontSize: 11,
        }}
      >
        For entertainment purposes only.
      </p>
    </main>
  );
}
