import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  View,
} from "react-native";
import { palette, radii, spacing } from "../lib/theme";
import { presentPaywall } from "../lib/revenuecat";
import { track } from "../lib/analytics";

interface Props {
  visible: boolean;
  onClose: () => void;
  onUnlocked: () => void;
}

const BENEFITS = [
  "Unlock the hidden half of every reading",
  "Compare palms with your bf, gf, or best friend",
  "Unlimited re-readings as your palm shifts",
];

export function PaywallSheet({ visible, onClose, onUnlocked }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function purchase() {
    setBusy(true);
    setError(null);
    track("paywall_purchase_tap");
    try {
      const ok = await presentPaywall();
      if (ok) {
        track("paywall_purchase_success");
        onUnlocked();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Purchase failed";
      setError(message);
      track("paywall_purchase_failed", { message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: palette.overlay,
          justifyContent: "flex-end",
        }}
      >
        <View
          style={{
            backgroundColor: palette.bgElevated,
            borderTopLeftRadius: radii.xl,
            borderTopRightRadius: radii.xl,
            padding: spacing.xl,
            paddingBottom: spacing.xxl,
          }}
        >
          <Text
            style={{
              color: palette.gold,
              letterSpacing: 4,
              fontSize: 12,
              textTransform: "uppercase",
              marginBottom: 8,
            }}
          >
            Premium
          </Text>
          <Text
            style={{
              color: palette.ink,
              fontSize: 32,
              fontFamily: "PlayfairDisplay_700Bold",
              marginBottom: 20,
            }}
          >
            See the rest of your palm.
          </Text>
          {BENEFITS.map((b) => (
            <View
              key={b}
              style={{
                flexDirection: "row",
                marginBottom: 12,
                alignItems: "flex-start",
              }}
            >
              <Text
                style={{ color: palette.gold, marginRight: 10, fontSize: 18 }}
              >
                ✦
              </Text>
              <Text style={{ color: palette.ink, flex: 1, fontSize: 16 }}>
                {b}
              </Text>
            </View>
          ))}
          <Pressable
            onPress={purchase}
            disabled={busy}
            style={{
              marginTop: spacing.lg,
              backgroundColor: palette.gold,
              borderRadius: radii.pill,
              paddingVertical: 16,
              alignItems: "center",
            }}
          >
            {busy ? (
              <ActivityIndicator color={palette.bg} />
            ) : (
              <Text
                style={{ color: palette.bg, fontWeight: "700", fontSize: 16 }}
              >
                Subscribe — $2.99 / month
              </Text>
            )}
          </Pressable>
          {error ? (
            <Text style={{ color: palette.danger, marginTop: 12 }}>
              {error}
            </Text>
          ) : null}
          <Pressable onPress={onClose} style={{ marginTop: 16 }}>
            <Text
              style={{ color: palette.inkFaint, textAlign: "center" }}
            >
              Maybe later
            </Text>
          </Pressable>
          <Text
            style={{
              color: palette.inkFaint,
              fontSize: 11,
              textAlign: "center",
              marginTop: 16,
            }}
          >
            For entertainment purposes only.
          </Text>
        </View>
      </View>
    </Modal>
  );
}
