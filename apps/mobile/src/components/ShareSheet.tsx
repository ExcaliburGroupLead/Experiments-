import React, { useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text } from "react-native";
import * as Sharing from "expo-sharing";
import { palette, radii } from "../lib/theme";
import { generateShareCard } from "../lib/api";
import { track } from "../lib/analytics";

interface Props {
  readingId: string;
}

export function ShareButton({ readingId }: Props) {
  const [busy, setBusy] = useState(false);

  async function share() {
    setBusy(true);
    track("share_tap", { reading_id: readingId });
    try {
      const card = await generateShareCard(readingId, "story");
      const can = await Sharing.isAvailableAsync();
      if (can) {
        await Sharing.shareAsync(card.url, {
          dialogTitle: "Share your palm reading",
          mimeType: "image/png",
        });
        track("share_completed", { reading_id: readingId, slug: card.slug });
      } else {
        Alert.alert("Share unavailable on this device.");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Share failed";
      Alert.alert("Could not share", message);
      track("share_failed", { reading_id: readingId, message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable
      onPress={share}
      disabled={busy}
      style={{
        backgroundColor: palette.gold,
        borderRadius: radii.pill,
        paddingVertical: 14,
        paddingHorizontal: 28,
        alignItems: "center",
      }}
    >
      {busy ? (
        <ActivityIndicator color={palette.bg} />
      ) : (
        <Text style={{ color: palette.bg, fontWeight: "700" }}>
          Share my reading
        </Text>
      )}
    </Pressable>
  );
}
