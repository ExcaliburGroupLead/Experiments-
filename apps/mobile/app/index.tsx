import React, { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { PalmCamera } from "@/components/PalmCamera";
import { MysticalBackground } from "@/components/MysticalBackground";
import { captureAndUploadPalm } from "@/lib/api";
import { ensureSignedIn } from "@/lib/supabase";
import { track } from "@/lib/analytics";
import { palette, spacing } from "@/lib/theme";

export default function Capture() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [showCamera, setShowCamera] = useState(false);

  async function onCapture(uri: string) {
    setBusy(true);
    track("palm_capture");
    try {
      const userId = await ensureSignedIn();
      const readingId = await captureAndUploadPalm(userId, uri);
      track("palm_uploaded", { reading_id: readingId });
      router.replace({
        pathname: "/reading/[id]",
        params: { id: readingId },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload failed";
      Alert.alert("Could not start your reading", message);
      track("palm_upload_failed", { message });
    } finally {
      setBusy(false);
    }
  }

  if (showCamera) {
    return (
      <MysticalBackground>
        <PalmCamera onCapture={onCapture} busy={busy} />
      </MysticalBackground>
    );
  }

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
            letterSpacing: 6,
            textTransform: "uppercase",
            fontSize: 12,
            marginBottom: 16,
          }}
        >
          Palm
        </Text>
        <Text
          style={{
            color: palette.ink,
            fontSize: 44,
            lineHeight: 50,
            fontFamily: "PlayfairDisplay_700Bold",
            marginBottom: 18,
          }}
        >
          Read what your hand has been trying to tell you.
        </Text>
        <Text
          style={{
            color: palette.inkDim,
            fontSize: 16,
            lineHeight: 24,
            marginBottom: 40,
          }}
        >
          Snap a photo of your open palm. We'll trace your lines and write
          you a reading.
        </Text>
        <Pressable
          onPress={() => setShowCamera(true)}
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
        <Text
          style={{
            color: palette.inkFaint,
            textAlign: "center",
            marginTop: spacing.xl,
            fontSize: 11,
          }}
        >
          For entertainment purposes only.
        </Text>
      </View>
    </MysticalBackground>
  );
}
