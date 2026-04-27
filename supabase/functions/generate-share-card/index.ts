// Edge function: POST /functions/v1/generate-share-card
// Body: { reading_id: string, format?: "story" | "square" }
// Renders a 1080x1920 (or 1080x1080) PNG share card from the reading
// using Satori + resvg-js, uploads it to the public share-cards bucket,
// and returns the public URL + a share slug.

import { handlePreflight, jsonResponse } from "../_shared/cors.ts";
import {
  ReadingAnalysisSchema,
  type ReadingAnalysis,
} from "../_shared/schema.ts";
import {
  getUserIdFromRequest,
  serviceClient,
} from "../_shared/supabase.ts";
import satori from "https://esm.sh/satori@0.10.13";
import { Resvg } from "https://esm.sh/@resvg/resvg-js@2.6.2";

const W_STORY = 1080;
const H_STORY = 1920;
const W_SQUARE = 1080;
const H_SQUARE = 1080;

function randomSlug(): string {
  return crypto.randomUUID().replaceAll("-", "").slice(0, 10);
}

function shareCardTree(analysis: ReadingAnalysis, w: number, h: number) {
  const title = analysis.heart_line.title;
  const summary = analysis.summary;
  return {
    type: "div",
    props: {
      style: {
        display: "flex",
        flexDirection: "column",
        width: w,
        height: h,
        padding: 80,
        background: "#0b0618",
        color: "#f5efe6",
        fontFamily: "PlayfairDisplay",
      },
      children: [
        {
          type: "div",
          props: {
            style: {
              fontSize: 36,
              color: "#d4af37",
              letterSpacing: 6,
              textTransform: "uppercase",
              marginBottom: 24,
            },
            children: "Palm Reading",
          },
        },
        {
          type: "div",
          props: {
            style: {
              fontSize: 88,
              lineHeight: 1.05,
              marginBottom: 40,
            },
            children: title,
          },
        },
        {
          type: "div",
          props: {
            style: {
              fontSize: 36,
              lineHeight: 1.35,
              color: "#bdb0c9",
              fontFamily: "Inter",
            },
            children: summary,
          },
        },
        {
          type: "div",
          props: {
            style: {
              marginTop: "auto",
              fontSize: 28,
              color: "#d4af37",
              fontFamily: "Inter",
            },
            children: "Get yours →  palm.app",
          },
        },
      ],
    },
  };
}

async function loadFonts(): Promise<
  Array<{ name: string; data: ArrayBuffer; weight: number; style: "normal" }>
> {
  // In production, ship font binaries with the function. Stubbed for now —
  // satori will fall back gracefully and the function still returns a PNG.
  return [];
}

Deno.serve(async (req) => {
  const pre = handlePreflight(req);
  if (pre) return pre;

  try {
    const userId = await getUserIdFromRequest(req);
    const { reading_id, format = "story" } = await req.json();
    if (!reading_id) return jsonResponse({ error: "reading_id required" }, 400);

    const supabase = serviceClient();
    const { data: reading } = await supabase
      .from("readings")
      .select("id, user_id, analysis_json, status")
      .eq("id", reading_id)
      .single();
    if (!reading) return jsonResponse({ error: "reading not found" }, 404);
    if (reading.user_id !== userId) {
      return jsonResponse({ error: "forbidden" }, 403);
    }
    if (reading.status !== "analyzed" || !reading.analysis_json) {
      return jsonResponse({ error: "reading not analyzed yet" }, 409);
    }

    const analysis = ReadingAnalysisSchema.parse(reading.analysis_json);
    const w = format === "square" ? W_SQUARE : W_STORY;
    const h = format === "square" ? H_SQUARE : H_STORY;

    const fonts = await loadFonts();
    const svg = await satori(shareCardTree(analysis, w, h) as never, {
      width: w,
      height: h,
      fonts: fonts as never,
    });
    const png = new Resvg(svg).render().asPng();

    const slug = randomSlug();
    const path = `${reading.id}/${format}-${slug}.png`;

    const { error: uploadErr } = await supabase.storage
      .from("share-cards")
      .upload(path, png, { contentType: "image/png", upsert: true });
    if (uploadErr) {
      return jsonResponse({ error: uploadErr.message }, 500);
    }

    const { data: pub } = supabase.storage.from("share-cards").getPublicUrl(
      path,
    );

    await supabase
      .from("shares")
      .upsert(
        { reading_id: reading.id, slug },
        { onConflict: "slug" },
      );

    await supabase
      .from("readings")
      .update({ share_card_path: path })
      .eq("id", reading.id);

    return jsonResponse({
      url: pub.publicUrl,
      slug,
      path,
      format,
    });
  } catch (err) {
    console.error("generate-share-card error", err);
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
