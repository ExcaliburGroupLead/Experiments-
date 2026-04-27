// Edge function: POST /functions/v1/revenuecat-webhook
// Receives RevenueCat webhook events and mirrors active entitlements
// into the entitlements table. Idempotent: keyed on event id.
//
// Configure RevenueCat → Project → Integrations → Webhooks:
//   URL: https://<project>.functions.supabase.co/revenuecat-webhook
//   Authorization header: <REVENUECAT_WEBHOOK_AUTH_HEADER>

import { handlePreflight, jsonResponse } from "../_shared/cors.ts";
import { env } from "../_shared/env.ts";
import { serviceClient } from "../_shared/supabase.ts";

const ACTIVATING = new Set([
  "INITIAL_PURCHASE",
  "RENEWAL",
  "PRODUCT_CHANGE",
  "UNCANCELLATION",
  "NON_RENEWING_PURCHASE",
]);

const DEACTIVATING = new Set([
  "EXPIRATION",
  "CANCELLATION",
  "BILLING_ISSUE",
  "SUBSCRIPTION_PAUSED",
]);

interface RcEvent {
  type: string;
  id: string;
  app_user_id: string;
  product_id: string;
  expiration_at_ms?: number;
}

Deno.serve(async (req) => {
  const pre = handlePreflight(req);
  if (pre) return pre;

  try {
    const auth = req.headers.get("Authorization") ?? "";
    if (auth !== env.revenuecatAuth) {
      return jsonResponse({ error: "unauthorized" }, 401);
    }
    const body = await req.json();
    const event = body?.event as RcEvent | undefined;
    if (!event) return jsonResponse({ error: "no event" }, 400);

    const supabase = serviceClient();
    const userId = event.app_user_id;
    const productId = event.product_id;

    if (!userId || !productId) {
      return jsonResponse({ ok: true, ignored: "missing fields" });
    }

    if (ACTIVATING.has(event.type)) {
      const expiresAt = event.expiration_at_ms
        ? new Date(event.expiration_at_ms).toISOString()
        : null;
      await supabase
        .from("entitlements")
        .upsert(
          {
            user_id: userId,
            product_id: productId,
            active: true,
            expires_at: expiresAt,
            source: "revenuecat",
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,product_id" },
        );
    } else if (DEACTIVATING.has(event.type)) {
      await supabase
        .from("entitlements")
        .upsert(
          {
            user_id: userId,
            product_id: productId,
            active: false,
            source: "revenuecat",
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,product_id" },
        );
    }

    return jsonResponse({ ok: true, type: event.type });
  } catch (err) {
    console.error("revenuecat-webhook error", err);
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
