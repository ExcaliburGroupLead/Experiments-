import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { currentUser } from "@/lib/server/auth";
import { withDb } from "@/lib/server/db";

export const runtime = "nodejs";
export const maxDuration = 120;

interface GradeResult {
  mode: "ai" | "demo";
  identified: { name: string; setName: string; game: string };
  subGrades: { centering: number; corners: number; edges: number; surface: number };
  overallGrade: number;
  gradeLabel: string;
  psaProbabilities: Array<{ grade: number; probability: number }>;
  marketValueGBP: number | null;
  confidence: "high" | "medium" | "low";
  notes: string;
  creditsRemaining: number | null;
}

const GRADE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "identified",
    "subGrades",
    "overallGrade",
    "gradeLabel",
    "psaProbabilities",
    "marketValueGBP",
    "confidence",
    "notes",
  ],
  properties: {
    identified: {
      type: "object",
      additionalProperties: false,
      required: ["name", "setName", "game"],
      properties: {
        name: { type: "string" },
        setName: { type: "string" },
        game: { type: "string" },
      },
    },
    subGrades: {
      type: "object",
      additionalProperties: false,
      required: ["centering", "corners", "edges", "surface"],
      properties: {
        centering: { type: "number" },
        corners: { type: "number" },
        edges: { type: "number" },
        surface: { type: "number" },
      },
    },
    overallGrade: { type: "number" },
    gradeLabel: {
      type: "string",
      enum: [
        "Gem Mint",
        "Mint",
        "Near Mint-Mint",
        "Near Mint",
        "Excellent-Mint",
        "Excellent",
        "Very Good-Excellent",
        "Very Good",
        "Good",
        "Poor",
      ],
    },
    psaProbabilities: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["grade", "probability"],
        properties: {
          grade: { type: "integer" },
          probability: { type: "integer" },
        },
      },
    },
    marketValueGBP: { anyOf: [{ type: "number" }, { type: "null" }] },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
    notes: { type: "string" },
  },
} as const;

const GRADING_PROMPT = `You are the grading engine for a trading-card grading service. Analyse the supplied card photo(s) — front, and back if provided — exactly like a professional grader:

1. Identify the card: name, set, and game (pokemon, magic, yugioh, sports, onepiece, lorcana, or other).
2. Score four attributes on the standard 1-10 scale (half grades allowed):
   - centering: border consistency front and back (60/40 front, 75/25 back or better for a 10)
   - corners: whitening, fraying, dings, rounding on each corner
   - edges: whitening, chips, nicks, rough cutting along the full perimeter
   - surface: scratches, print lines, blemishes, holo scratches
3. Combine into an overall grade (weight surface and corners most; the overall grade cannot exceed the lowest sub-grade by more than 1 point).
4. Estimate PSA outcome probabilities for grades 10, 9 and 8 (integers summing to <= 100).
5. Estimate current market value in GBP for this card at this grade (null if you cannot identify the card).
6. Write 2-3 sentences of notes describing the specific flaws you observed and what limits the grade.

If the image is not a trading card, still return the schema with confidence "low", game "other" and explain in notes. Be honest about image-quality limits: blurry or cropped photos reduce confidence, not the grade.`;

function demoGrade(seedHex: string): Omit<GradeResult, "mode" | "creditsRemaining"> {
  // Deterministic pseudo-grade derived from the image bytes so the demo
  // behaves consistently for the same upload.
  const seed = parseInt(seedHex.slice(0, 8), 16);
  const pick = (n: number, offset: number) => ((seed >> offset) % n + n) % n;
  const half = (v: number) => Math.round(v * 2) / 2;
  const base = 7 + pick(7, 3) * 0.5; // 7.0 – 10.0
  const clamp = (v: number) => Math.min(10, Math.max(6, half(v)));
  const sub = {
    centering: clamp(base + (pick(3, 7) - 1) * 0.5),
    corners: clamp(base + (pick(3, 11) - 1) * 0.5),
    edges: clamp(base + (pick(3, 13) - 1) * 0.5),
    surface: clamp(base + (pick(3, 17) - 1) * 0.5),
  };
  const overall = Math.min(half(base), Math.min(...Object.values(sub)) + 1);
  const labels: Array<[number, string]> = [
    [9.5, "Gem Mint"],
    [9, "Mint"],
    [8, "Near Mint-Mint"],
    [7, "Near Mint"],
    [0, "Excellent"],
  ];
  const label = labels.find(([min]) => overall >= min)?.[1] ?? "Excellent";
  const p10 = overall >= 9.5 ? 40 + pick(20, 19) : overall >= 9 ? 15 + pick(15, 19) : 4;
  return {
    identified: { name: "Unrecognised card (demo mode)", setName: "—", game: "other" },
    subGrades: sub,
    overallGrade: overall,
    gradeLabel: label,
    psaProbabilities: [
      { grade: 10, probability: p10 },
      { grade: 9, probability: 35 },
      { grade: 8, probability: Math.max(0, 55 - p10) },
    ],
    marketValueGBP: null,
    confidence: "low",
    notes:
      "Demo mode: no ANTHROPIC_API_KEY is configured on the server, so this grade was generated deterministically from the image data rather than by AI vision analysis. Set the key in apps/tcgrader/.env.local to enable real grading.",
  };
}

function parseDataUrl(dataUrl: string): { mediaType: string; data: string } | null {
  const match = /^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/s.exec(dataUrl);
  if (!match || !match[1] || !match[2]) return null;
  return { mediaType: match[1], data: match[2] };
}

export async function POST(request: Request) {
  let body: { front?: string; back?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body.front) {
    return NextResponse.json({ error: "A front photo is required." }, { status: 400 });
  }
  const front = parseDataUrl(body.front);
  if (!front) {
    return NextResponse.json(
      { error: "Front photo must be a PNG, JPEG, WebP or GIF data URL." },
      { status: 400 }
    );
  }
  const back = body.back ? parseDataUrl(body.back) : null;

  // ~6MB base64 cap per image keeps requests within API limits.
  if (front.data.length > 8_000_000 || (back && back.data.length > 8_000_000)) {
    return NextResponse.json(
      { error: "Image too large — please use photos under 6MB." },
      { status: 413 }
    );
  }

  const user = await currentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to grade cards. New accounts include grade credits." },
      { status: 401 }
    );
  }
  const isAdmin = user.role === "admin";
  if (!isAdmin && user.credits < 1) {
    return NextResponse.json(
      { error: "You are out of grade credits. Upgrade your plan to get more." },
      { status: 402 }
    );
  }

  const hash = createHash("sha256").update(front.data).digest("hex");
  let result: Omit<GradeResult, "creditsRemaining">;

  const hasKey = Boolean(
    process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN
  );
  if (!hasKey) {
    result = { mode: "demo", ...demoGrade(hash) };
  } else {
    try {
      const client = new Anthropic();
      const content: Anthropic.ContentBlockParam[] = [
        {
          type: "image",
          source: {
            type: "base64",
            media_type: front.mediaType as "image/png",
            data: front.data,
          },
        },
      ];
      if (back) {
        content.push({
          type: "image",
          source: {
            type: "base64",
            media_type: back.mediaType as "image/png",
            data: back.data,
          },
        });
      }
      content.push({
        type: "text",
        text: back
          ? "Front and back photos of the card, in that order. Grade it."
          : "Front photo only (no back supplied — cap centering confidence accordingly). Grade it.",
      });

      const response = await client.messages.create({
        model: "claude-opus-4-8",
        max_tokens: 2048,
        thinking: { type: "adaptive" },
        output_config: {
          effort: "low",
          format: { type: "json_schema", schema: GRADE_SCHEMA },
        },
        system: GRADING_PROMPT,
        messages: [{ role: "user", content }],
      });

      if (response.stop_reason === "refusal") {
        return NextResponse.json(
          { error: "The grading model declined to analyse this image." },
          { status: 422 }
        );
      }
      const textBlock = response.content.find(
        (b): b is Anthropic.TextBlock => b.type === "text"
      );
      if (!textBlock) throw new Error("No text content in model response");
      result = { mode: "ai", ...JSON.parse(textBlock.text) };
    } catch (err) {
      if (err instanceof Anthropic.APIError) {
        return NextResponse.json(
          { error: `Grading service error (${err.status ?? "network"}). Try again shortly.` },
          { status: 502 }
        );
      }
      return NextResponse.json(
        { error: "Grading failed unexpectedly. Try again." },
        { status: 500 }
      );
    }
  }

  const creditsRemaining = withDb((db) => {
    const u = db.users.find((x) => x.id === user.id);
    let remaining: number | null = null;
    if (u) {
      if (u.role !== "admin") u.credits = Math.max(0, u.credits - 1);
      remaining = u.role === "admin" ? null : u.credits;
    }
    db.grades.unshift({
      id: `grd_${randomBytes(6).toString("hex")}`,
      userId: user.id,
      username: user.username,
      game: result.identified.game,
      cardName: result.identified.name,
      overallGrade: result.overallGrade,
      gradeLabel: result.gradeLabel,
      subGrades: result.subGrades,
      marketValueGBP: result.marketValueGBP,
      mode: result.mode,
      createdAt: new Date().toISOString(),
    });
    db.grades = db.grades.slice(0, 500);
    return remaining;
  });

  return NextResponse.json({ ...result, creditsRemaining } satisfies GradeResult);
}
