// Edge function: POST /functions/v1/analyze-palm
// Body: { reading_id: string }
// Reads the user's uploaded palm photo from storage, calls gpt-4o vision
// in JSON mode, validates the result, persists it, and returns the
// payload with paid sections stripped if the caller has no premium
// entitlement.

import { handlePreflight, jsonResponse } from "../_shared/cors.ts";
import { chatJSON } from "../_shared/openai.ts";
import {
  PREMIUM_PRODUCT_ID,
  ReadingAnalysisSchema,
  stripPaidSections,
  type ReadingAnalysis,
} from "../_shared/schema.ts";
import {
  getUserIdFromRequest,
  serviceClient,
} from "../_shared/supabase.ts";

const SYSTEM = `You are an expert palm-reading guide writer. You produce poetic but grounded readings in the style of Co-Star: warm, specific, mystical without being silly. Never make medical, financial, or definitive future predictions. Output ONLY valid JSON.`;

const USER_INSTRUCTIONS = `Analyze the attached photo of an open palm. Return a JSON object with keys: summary, at_a_glance, heart_line, head_line, life_line, fate_line, sun_line (each {title, qualities[], interpretation}), palm_features {shape, fingers, thumb, mounts}, what_this_means {strengths, challenges, love, career_path}, palm_line_overlay {heart, head, life, fate?, sun?} where each line is an array of 6-12 {x,y} points normalized 0..1 tracing the line on the palm. Tone: mystical-minimal, second person, no fortune-telling claims.`;

Deno.serve(async (req) => {
  const pre = handlePreflight(req);
  if (pre) return pre;

  try {
    const userId = await getUserIdFromRequest(req);
    const { reading_id } = await req.json();
    if (!reading_id) return jsonResponse({ error: "reading_id required" }, 400);

    const supabase = serviceClient();

    const { data: reading, error: readErr } = await supabase
      .from("readings")
      .select("id, user_id, palm_image_path, status, analysis_json")
      .eq("id", reading_id)
      .single();
    if (readErr || !reading) {
      return jsonResponse({ error: "reading not found" }, 404);
    }
    if (reading.user_id !== userId) {
      return jsonResponse({ error: "forbidden" }, 403);
    }

    let analysis: ReadingAnalysis;

    if (reading.status === "analyzed" && reading.analysis_json) {
      analysis = ReadingAnalysisSchema.parse(reading.analysis_json);
    } else {
      const { data: signed, error: signErr } = await supabase.storage
        .from("palms")
        .createSignedUrl(reading.palm_image_path, 60);
      if (signErr || !signed) {
        return jsonResponse({ error: "could not sign palm image" }, 500);
      }

      const raw = await chatJSON<unknown>({
        messages: [
          { role: "system", content: SYSTEM },
          {
            role: "user",
            content: [
              { type: "text", text: USER_INSTRUCTIONS },
              { type: "image_url", image_url: { url: signed.signedUrl } },
            ],
          },
        ],
      });

      const parsed = ReadingAnalysisSchema.safeParse(raw);
      if (!parsed.success) {
        await supabase
          .from("readings")
          .update({
            status: "failed",
            error_message: `schema: ${parsed.error.message.slice(0, 500)}`,
          })
          .eq("id", reading.id);
        return jsonResponse(
          { error: "model returned invalid schema" },
          502,
        );
      }
      analysis = parsed.data;

      await supabase
        .from("readings")
        .update({
          analysis_json: analysis,
          status: "analyzed",
          analyzed_at: new Date().toISOString(),
        })
        .eq("id", reading.id);
    }

    const { data: ent } = await supabase
      .from("entitlements")
      .select("active, expires_at")
      .eq("user_id", userId)
      .eq("product_id", PREMIUM_PRODUCT_ID)
      .maybeSingle();
    const hasPremium = !!ent?.active &&
      (!ent.expires_at || new Date(ent.expires_at) > new Date());

    const payload = hasPremium ? analysis : stripPaidSections(analysis);

    return jsonResponse({
      reading_id: reading.id,
      premium: hasPremium,
      analysis: payload,
    });
  } catch (err) {
    console.error("analyze-palm error", err);
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
