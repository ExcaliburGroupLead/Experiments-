import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MysticalBackground } from "@/components/MysticalBackground";
import { ensureSignedIn, supabase } from "@/lib/supabase";
import { palette, spacing } from "@/lib/theme";
import { track } from "@/lib/analytics";

export default function InviteScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const [invite, setInvite] = useState<
    { kind: string; from_user_id: string; reading_a_id: string } | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    track("invite_landing_view", { slug });
    (async () => {
      await ensureSignedIn();
      const { data, error } = await supabase
        .from("invites")
        .select("kind, from_user_id, reading_a_id")
        .eq("slug", slug)
        .maybeSingle();
      if (error || !data) {
        setError("This invitation has expired or was not found.");
        return;
      }
      setInvite(data);
    })();
  }, [slug]);

  if (error) {
    return (
      <MysticalBackground>
        <View
          style={{
            flex: 1,
            padding: spacing.xl,
            justifyContent: "center",
          }}
        >
          <Text style={{ color: palette.ink, fontSize: 22 }}>{error}</Text>
        </View>
      </MysticalBackground>
    );
  }

  if (!invite) {
    return (
      <MysticalBackground>
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <ActivityIndicator color={palette.gold} />
        </View>
      </MysticalBackground>
    );
  }

  const friendCopy: Record<string, string> = {
    bf: "Your boyfriend",
    gf: "Your girlfriend",
    bff: "Your best friend",
    family: "Someone close to you",
  };

  return (
    <MysticalBackground>
      <View
        style={{
          flex: 1,
          padding: spacing.xl,
          justifyContent: "center",
        }}
      >
        <Text
          style={{
            color: palette.gold,
            letterSpacing: 4,
            textTransform: "uppercase",
            marginBottom: 12,
          }}
        >
          An invitation
        </Text>
        <Text
          style={{
            color: palette.ink,
            fontSize: 36,
            fontFamily: "PlayfairDisplay_700Bold",
            lineHeight: 42,
            marginBottom: 18,
          }}
        >
          {friendCopy[invite.kind] ?? "Someone"} wants to read palms with you.
        </Text>
        <Text style={{ color: palette.inkDim, fontSize: 16, marginBottom: 36 }}>
          Take a photo of your palm. We'll write your reading and compare it
          with theirs.
        </Text>
        <Pressable
          onPress={() => router.replace("/")}
          style={{
            backgroundColor: palette.gold,
            paddingVertical: 16,
            borderRadius: 999,
            alignItems: "center",
          }}
        >
          <Text style={{ color: palette.bg, fontWeight: "700", fontSize: 16 }}>
            Read my palm
          </Text>
        </Pressable>
      </View>
    </MysticalBackground>
  );
}
