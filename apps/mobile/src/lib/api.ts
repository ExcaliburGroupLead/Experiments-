import * as ImageManipulator from "expo-image-manipulator";
import { supabase } from "./supabase";
import {
  ReadingAnalysisSchema,
  type ReadingAnalysis,
} from "@palm/shared";

export interface AnalyzeResponse {
  reading_id: string;
  premium: boolean;
  analysis: ReadingAnalysis | Partial<ReadingAnalysis>;
}

export async function captureAndUploadPalm(
  userId: string,
  localUri: string,
): Promise<string> {
  const compressed = await ImageManipulator.manipulateAsync(
    localUri,
    [{ resize: { width: 1024 } }],
    {
      compress: 0.85,
      format: ImageManipulator.SaveFormat.JPEG,
    },
  );

  const readingId = crypto.randomUUID();
  const path = `${userId}/${readingId}.jpg`;

  const fileRes = await fetch(compressed.uri);
  const blob = await fileRes.blob();

  const { error } = await supabase.storage
    .from("palms")
    .upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;

  const { error: rowErr } = await supabase.from("readings").insert({
    id: readingId,
    user_id: userId,
    palm_image_path: path,
    status: "pending",
  });
  if (rowErr) throw rowErr;

  return readingId;
}

export async function analyzePalm(readingId: string): Promise<AnalyzeResponse> {
  const { data, error } = await supabase.functions.invoke<AnalyzeResponse>(
    "analyze-palm",
    { body: { reading_id: readingId } },
  );
  if (error) throw error;
  if (!data) throw new Error("No analysis returned");
  return data;
}

export function parseAnalysis(json: unknown): Partial<ReadingAnalysis> {
  const parsed = ReadingAnalysisSchema.partial().safeParse(json);
  if (!parsed.success) {
    throw new Error(`Bad analysis: ${parsed.error.message}`);
  }
  return parsed.data;
}

export async function generateShareCard(
  readingId: string,
  format: "story" | "square" = "story",
): Promise<{ url: string; slug: string }> {
  const { data, error } = await supabase.functions.invoke<
    { url: string; slug: string }
  >("generate-share-card", {
    body: { reading_id: readingId, format },
  });
  if (error) throw error;
  if (!data) throw new Error("No share card returned");
  return data;
}

export async function createInvite(
  readingId: string,
  kind: "bf" | "gf" | "bff" | "family",
): Promise<{ slug: string; url: string }> {
  const slug = crypto.randomUUID().replaceAll("-", "").slice(0, 10);
  const { data: session } = await supabase.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) throw new Error("Not signed in");

  const { error } = await supabase.from("invites").insert({
    from_user_id: userId,
    reading_a_id: readingId,
    slug,
    kind,
  });
  if (error) throw error;
  const base = process.env.EXPO_PUBLIC_APP_URL ?? "https://palm.app";
  return { slug, url: `${base}/i/${slug}` };
}
