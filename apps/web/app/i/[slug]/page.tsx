import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ANDROID_URL, APP_URL, IOS_URL } from "@/lib/storeUrls";
import { supabase } from "@/lib/supabase";

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> },
): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: "An invitation to read palms",
    description: "Someone wants to compare palm readings with you.",
    openGraph: {
      title: "An invitation to read palms",
      description: "Someone wants to compare palm readings with you.",
      url: `${APP_URL}/i/${slug}`,
      images: [`${APP_URL}/og-invite.png`],
    },
  };
}

export default async function InviteLanding(
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const ua = (await headers()).get("user-agent") ?? "";

  const { data: invite } = await supabase
    .from("invites")
    .select("kind")
    .eq("slug", slug)
    .maybeSingle();

  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  if (isIOS) redirect(IOS_URL);
  if (isAndroid) redirect(ANDROID_URL);

  const friendCopy: Record<string, string> = {
    bf: "Your boyfriend",
    gf: "Your girlfriend",
    bff: "Your best friend",
    family: "Someone close to you",
  };
  const who = (invite && friendCopy[invite.kind]) ?? "Someone";

  return (
    <main
      style={{
        maxWidth: 560,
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
          fontSize: 12,
          marginBottom: 16,
        }}
      >
        An invitation
      </p>
      <h1
        style={{
          fontFamily: "Georgia, serif",
          fontSize: 44,
          lineHeight: 1.1,
          marginBottom: 24,
        }}
      >
        {who} wants to read palms with you.
      </h1>
      <p style={{ color: "var(--ink-dim)", marginBottom: 32 }}>
        Open Palm on your phone to take your reading and compare.
      </p>
      <div
        style={{
          display: "flex",
          gap: 12,
          justifyContent: "center",
          flexWrap: "wrap",
        }}
      >
        <a
          href={IOS_URL}
          style={{
            background: "var(--gold)",
            color: "var(--bg)",
            padding: "14px 28px",
            borderRadius: 999,
            fontWeight: 700,
          }}
        >
          iPhone
        </a>
        <a
          href={ANDROID_URL}
          style={{
            border: "1px solid var(--gold)",
            color: "var(--gold)",
            padding: "14px 28px",
            borderRadius: 999,
            fontWeight: 700,
          }}
        >
          Android
        </a>
      </div>
    </main>
  );
}
