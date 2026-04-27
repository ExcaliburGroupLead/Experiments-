import React from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { MysticalBackground } from "@/components/MysticalBackground";
import { useEntitlements } from "@/hooks/useEntitlements";
import { supabase } from "@/lib/supabase";
import { palette, radii, spacing } from "@/lib/theme";

export default function Settings() {
  const { premium } = useEntitlements();

  return (
    <MysticalBackground>
      <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
        <View
          style={{
            backgroundColor: palette.bgCard,
            borderRadius: radii.lg,
            padding: spacing.lg,
            marginBottom: spacing.md,
          }}
        >
          <Text
            style={{
              color: palette.gold,
              letterSpacing: 3,
              textTransform: "uppercase",
              fontSize: 12,
              marginBottom: 8,
            }}
          >
            Subscription
          </Text>
          <Text style={{ color: palette.ink, fontSize: 18 }}>
            {premium ? "Premium — active" : "Free"}
          </Text>
        </View>

        <Pressable
          onPress={() => Linking.openURL("https://palm.app/privacy")}
          style={{ paddingVertical: 12 }}
        >
          <Text style={{ color: palette.ink }}>Privacy policy</Text>
        </Pressable>
        <Pressable
          onPress={() => Linking.openURL("https://palm.app/terms")}
          style={{ paddingVertical: 12 }}
        >
          <Text style={{ color: palette.ink }}>Terms</Text>
        </Pressable>
        <Pressable
          onPress={() => supabase.auth.signOut()}
          style={{ paddingVertical: 12 }}
        >
          <Text style={{ color: palette.danger }}>Sign out</Text>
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
      </ScrollView>
    </MysticalBackground>
  );
}
