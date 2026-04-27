// Edge function: POST /functions/v1/analyze-compatibility
// Body: { pair_id: string }
// Compares two readings into a compatibility analysis. Gated by the
// inviter's premium entitlement: friend (reading_b) gets a free reading
// regardless, but the combined view requires the inviter's subscription.
//
// v2 — scaffolded so the schema is in place.

import { handlePreflight, jsonResponse } from "../_shared/cors.ts";
import { chatJSON } from "../_shared/openai.ts";
import { PREMIUM_PRODUCT_ID } from "../_shared/schema.ts";
import {
  getUserIdFromRequest,
  serviceClient,
} from "../_shared/supabase.ts";

const SYSTEM = `You are a relationship-insights writer working from two structured palm readings. Tone: warm, honest, Co-Star-style. No prescriptions, no predictions of doom. Output ONLY valid JSON.`;

Deno.serve(async (req) => {
  const pre = handlePreflight(req);
  if (pre) return pre;

  try {
    const userId = await getUserIdFromRequest(req);
    const { pair_id } = await req.json();
    if (!pair_id) return jsonResponse({ error: "pair_id required" }, 400);

    const supabase = serviceClient();

    const { data: pair, error: pairErr } = await supabase
      .from("compatibility_pairs")
      .select(
        "id, reading_a_id, reading_b_id, combined_json, initiated_by_user_id",
      )
      .eq("id", pair_id)
      .single();
    if (pairErr || !pair) return jsonResponse({ error: "pair not found" }, 404);

    const { data: ent } = await supabase
      .from("entitlements")
      .select("active, expires_at")
      .eq("user_id", pair.initiated_by_user_id)
      .eq("product_id", PREMIUM_PRODUCT_ID)
      .maybeSingle();
    const inviterHasPremium = !!ent?.active &&
      (!ent.expires_at || new Date(ent.expires_at) > new Date());
    if (!inviterHasPremium) {
      return jsonResponse({ error: "premium required", paywall: true }, 402);
    }

    if (pair.combined_json) {
      return jsonResponse({ pair_id: pair.id, analysis: pair.combined_json });
    }

    const { data: readings, error: rErr } = await supabase
      .from("readings")
      .select("id, user_id, analysis_json")
      .in("id", [pair.reading_a_id, pair.reading_b_id]);
    if (rErr || !readings || readings.length !== 2) {
      return jsonResponse({ error: "readings not found" }, 404);
    }

    const a = readings.find((r) => r.id === pair.reading_a_id)?.analysis_json;
    const b = readings.find((r) => r.id === pair.reading_b_id)?.analysis_json;
    if (!a || !b) {
      return jsonResponse({ error: "readings not analyzed yet" }, 409);
    }

    const isParty = readings.some((r) => r.user_id === userId) ||
      pair.initiated_by_user_id === userId;
    if (!isParty) return jsonResponse({ error: "forbidden" }, 403);

    const result = await chatJSON<unknown>({
      messages: [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content:
            `Compare these two palm readings into a compatibility analysis with keys: summary (2 sentences), score (0-100 integer), strengths (3-5 strings), tensions (2-4 strings), advice (2-3 sentences).\n\nReading A:\n${
              JSON.stringify(a)
            }\n\nReading B:\n${JSON.stringify(b)}`,
        },
      ],
    });

    await supabase
      .from("compatibility_pairs")
      .update({ combined_json: result })
      .eq("id", pair.id);

    return jsonResponse({ pair_id: pair.id, analysis: result });
  } catch (err) {
    console.error("analyze-compatibility error", err);
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
