import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  PAID_SECTION_KEYS,
  READING_FOOTER_DISCLAIMER,
  type LineReading,
  type ReadingAnalysis,
} from "@palm/shared";
import { MysticalBackground } from "@/components/MysticalBackground";
import { PalmLineOverlay } from "@/components/PalmLineOverlay";
import { ReadingCard } from "@/components/ReadingCard";
import { PaywallSheet } from "@/components/PaywallSheet";
import { ShareButton } from "@/components/ShareSheet";
import { useReading } from "@/hooks/useReading";
import { useEntitlements } from "@/hooks/useEntitlements";
import { palette, spacing } from "@/lib/theme";
import { supabase } from "@/lib/supabase";
import { createInvite } from "@/lib/api";
import * as Sharing from "expo-sharing";

const PALM_W = 320;
const PALM_H = 400;

function lineSection(
  key: keyof ReadingAnalysis,
  analysis: Partial<ReadingAnalysis>,
): { eyebrow: string; line: LineReading | undefined } {
  const eyebrowMap: Record<string, string> = {
    heart_line: "Heart Line",
    head_line: "Head Line",
    life_line: "Life Line",
    fate_line: "Fate Line",
    sun_line: "Sun Line",
  };
  return {
    eyebrow: eyebrowMap[key as string] ?? String(key),
    line: analysis[key] as LineReading | undefined,
  };
}

export default function ReadingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data, loading, error } = useReading(id);
  const { premium } = useEntitlements();
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [palmImageUrl, setPalmImageUrl] = useState<string | null>(null);

  React.useEffect(() => {
    if (!id) return;
    (async () => {
      const { data: r } = await supabase
        .from("readings")
        .select("palm_image_path")
        .eq("id", id)
        .single();
      if (!r?.palm_image_path) return;
      const { data: signed } = await supabase.storage
        .from("palms")
        .createSignedUrl(r.palm_image_path, 3600);
      if (signed?.signedUrl) setPalmImageUrl(signed.signedUrl);
    })();
  }, [id]);

  async function inviteFriend() {
    if (!id) return;
    if (!premium) {
      setPaywallOpen(true);
      return;
    }
    const inv = await createInvite(id, "bf");
    const can = await Sharing.isAvailableAsync();
    if (can) await Sharing.shareAsync(inv.url);
  }

  if (loading) {
    return (
      <MysticalBackground>
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: spacing.xl,
          }}
        >
          <ActivityIndicator color={palette.gold} />
          <Text
            style={{
              color: palette.inkDim,
              marginTop: 16,
              textAlign: "center",
            }}
          >
            Reading the lines on your palm…
          </Text>
        </View>
      </MysticalBackground>
    );
  }

  if (error || !data) {
    return (
      <MysticalBackground>
        <View
          style={{
            flex: 1,
            padding: spacing.xl,
            justifyContent: "center",
          }}
        >
          <Text style={{ color: palette.ink, fontSize: 22, marginBottom: 12 }}>
            Couldn't read your palm.
          </Text>
          <Text style={{ color: palette.inkDim, marginBottom: 24 }}>
            {error ?? "Try a clearer photo with brighter light."}
          </Text>
          <Pressable
            onPress={() => router.replace("/")}
            style={{
              backgroundColor: palette.gold,
              padding: 14,
              borderRadius: 999,
              alignItems: "center",
            }}
          >
            <Text style={{ color: palette.bg, fontWeight: "700" }}>
              Try again
            </Text>
          </Pressable>
        </View>
      </MysticalBackground>
    );
  }

  const a = data.analysis;
  const showPaywall = !data.premium && !premium;

  return (
    <MysticalBackground>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
      >
        <Text
          style={{
            color: palette.gold,
            letterSpacing: 4,
            textTransform: "uppercase",
            fontSize: 12,
            marginBottom: 8,
          }}
        >
          Your reading
        </Text>
        <Text
          style={{
            color: palette.ink,
            fontSize: 30,
            fontFamily: "PlayfairDisplay_700Bold",
            marginBottom: spacing.md,
          }}
        >
          {a.summary ?? ""}
        </Text>

        <View
          style={{
            width: PALM_W,
            height: PALM_H,
            alignSelf: "center",
            marginVertical: spacing.lg,
            borderRadius: 24,
            overflow: "hidden",
            backgroundColor: palette.bgCard,
          }}
        >
          {palmImageUrl ? (
            <Image
              source={{ uri: palmImageUrl }}
              style={{ width: PALM_W, height: PALM_H }}
              resizeMode="cover"
            />
          ) : null}
          {a.palm_line_overlay ? (
            <PalmLineOverlay
              overlay={a.palm_line_overlay}
              width={PALM_W}
              height={PALM_H}
            />
          ) : null}
        </View>

        {a.at_a_glance ? (
          <ReadingCard
            eyebrow="At a glance"
            title="In a few words"
            body={a.at_a_glance}
          />
        ) : null}

        {(["heart_line", "head_line", "life_line", "fate_line", "sun_line"] as const)
          .map((key) => {
            const { eyebrow, line } = lineSection(key, a);
            const locked = PAID_SECTION_KEYS.includes(key) && !data.premium &&
              !premium;
            if (!line && !locked) return null;
            return (
              <ReadingCard
                key={key}
                eyebrow={eyebrow}
                title={line?.title ?? "Hidden"}
                qualities={line?.qualities}
                body={line?.interpretation ?? ""}
                locked={locked}
                onUnlock={() => setPaywallOpen(true)}
              />
            );
          })}

        {a.what_this_means ? (
          <>
            <ReadingCard
              eyebrow="Strengths"
              title="What you bring"
              body={a.what_this_means.strengths}
            />
            <ReadingCard
              eyebrow="Challenges"
              title="What to watch"
              body={a.what_this_means.challenges}
              locked={!data.premium && !premium}
              onUnlock={() => setPaywallOpen(true)}
            />
            <ReadingCard
              eyebrow="Love"
              title="In relationships"
              body={a.what_this_means.love}
              locked={!data.premium && !premium}
              onUnlock={() => setPaywallOpen(true)}
            />
            <ReadingCard
              eyebrow="Career"
              title="Your path"
              body={a.what_this_means.career_path}
              locked={!data.premium && !premium}
              onUnlock={() => setPaywallOpen(true)}
            />
          </>
        ) : showPaywall ? (
          <ReadingCard
            eyebrow="Premium"
            title="The other half of your reading"
            body=""
            locked
            onUnlock={() => setPaywallOpen(true)}
          />
        ) : null}

        <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
          <ShareButton readingId={id ?? ""} />
          <Pressable
            onPress={inviteFriend}
            style={{
              borderColor: palette.gold,
              borderWidth: 1,
              borderRadius: 999,
              paddingVertical: 14,
              alignItems: "center",
            }}
          >
            <Text style={{ color: palette.gold, fontWeight: "600" }}>
              Compare with my BF
            </Text>
          </Pressable>
        </View>

        <Text
          style={{
            color: palette.inkFaint,
            textAlign: "center",
            marginTop: spacing.xl,
            fontSize: 11,
          }}
        >
          {READING_FOOTER_DISCLAIMER}
        </Text>
      </ScrollView>

      <PaywallSheet
        visible={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        onUnlocked={() => setPaywallOpen(false)}
      />
    </MysticalBackground>
  );
}
