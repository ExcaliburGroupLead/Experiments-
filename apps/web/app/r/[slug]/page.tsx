import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { ANDROID_URL, APP_URL, IOS_URL } from "@/lib/storeUrls";
import { FREE_SECTION_KEYS, type ReadingAnalysis } from "@palm/shared";

interface ShareRow {
  reading_id: string;
  view_count: number;
  readings: { analysis_json: unknown; share_card_path: string | null } | null;
}

async function fetchShare(slug: string) {
  const { data, error } = await supabase
    .from("shares")
    .select("reading_id, view_count, readings(analysis_json, share_card_path)")
    .eq("slug", slug)
    .maybeSingle<ShareRow>();
  if (error || !data) return null;
  return data;
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> },
): Promise<Metadata> {
  const { slug } = await params;
  const share = await fetchShare(slug);
  if (!share) return { title: "Palm reading" };
  const cardPath = share.readings?.share_card_path;
  const ogImage = cardPath
    ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/share-cards/${cardPath}`
    : `${APP_URL}/og-default.png`;

  return {
    title: "A palm reading",
    description: "Snap your palm and get yours.",
    openGraph: {
      title: "A palm reading",
      description: "Snap your palm and get yours.",
      images: [{ url: ogImage, width: 1080, height: 1920 }],
    },
    twitter: {
      card: "summary_large_image",
      title: "A palm reading",
      images: [ogImage],
    },
  };
}

function freeOnly(analysis: ReadingAnalysis): Partial<ReadingAnalysis> {
  const out: Record<string, unknown> = {};
  for (const k of FREE_SECTION_KEYS) out[k] = analysis[k];
  return out as Partial<ReadingAnalysis>;
}

export default async function SharePage(
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const share = await fetchShare(slug);
  if (!share || !share.readings?.analysis_json) notFound();

  const analysis = freeOnly(share.readings!.analysis_json as ReadingAnalysis);

  return (
    <main
      style={{
        maxWidth: 640,
        margin: "0 auto",
        padding: "64px 24px 96px",
      }}
    >
      <p
        style={{
          color: "var(--gold)",
          letterSpacing: 6,
          textTransform: "uppercase",
          fontSize: 12,
          marginBottom: 8,
        }}
      >
        Palm reading
      </p>
      <h1
        style={{
          fontFamily: "Georgia, serif",
          fontSize: 40,
          lineHeight: 1.1,
          marginBottom: 24,
        }}
      >
        {analysis.summary}
      </h1>
      {analysis.at_a_glance ? (
        <p
          style={{
            color: "var(--ink-dim)",
            fontSize: 18,
            lineHeight: 1.5,
            marginBottom: 32,
          }}
        >
          {analysis.at_a_glance}
        </p>
      ) : null}
      {analysis.heart_line ? (
        <section
          style={{
            background: "var(--bg-elevated)",
            borderRadius: 22,
            padding: 24,
            marginBottom: 16,
          }}
        >
          <p
            style={{
              color: "var(--gold)",
              letterSpacing: 3,
              textTransform: "uppercase",
              fontSize: 12,
              marginBottom: 8,
            }}
          >
            Heart line
          </p>
          <h2 style={{ fontFamily: "Georgia, serif", marginBottom: 8 }}>
            {analysis.heart_line.title}
          </h2>
          <p style={{ color: "var(--ink-dim)" }}>
            {analysis.heart_line.interpretation}
          </p>
        </section>
      ) : null}
      <div
        style={{
          marginTop: 40,
          display: "flex",
          gap: 12,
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
          Get yours on iPhone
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
          Get yours on Android
        </Link>
      </div>
      <p style={{ color: "#7d6f8a", marginTop: 48, fontSize: 11 }}>
        For entertainment purposes only.
      </p>
    </main>
  );
}
