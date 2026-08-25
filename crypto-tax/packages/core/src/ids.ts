import { createHash } from "node:crypto";

// 0x1f (unit separator) between parts prevents ambiguity like ("ab","c") vs ("a","bc").
const SEP = "\x1f";

/**
 * Deterministic ID from a namespace plus natural-key parts. Re-running any
 * pipeline stage over the same inputs regenerates identical IDs, which is what
 * makes stage rebuilds idempotent upserts instead of duplications.
 */
export function deterministicId(namespace: string, ...parts: (string | number | bigint)[]): string {
  const h = createHash("sha256");
  h.update(namespace);
  for (const part of parts) {
    h.update(SEP);
    h.update(typeof part === "string" ? part : part.toString());
  }
  return h.digest("hex").slice(0, 32);
}

/** Full sha256 hex of raw payload content — the raw_records primary key. */
export function contentHash(payload: string | Uint8Array): string {
  return createHash("sha256").update(payload).digest("hex");
}
