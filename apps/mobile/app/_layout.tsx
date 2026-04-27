import "../global.css";
import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ensureSignedIn, supabase } from "@/lib/supabase";
import { configureRevenueCat } from "@/lib/revenuecat";
import { identify } from "@/lib/analytics";
import { palette } from "@/lib/theme";
import { ActivityIndicator, View } from "react-native";

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const userId = await ensureSignedIn();
      configureRevenueCat(userId);
      identify(userId);
      setReady(true);
    })().catch((err) => {
      console.error("init failed", err);
      setReady(true);
    });

    const sub = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user?.id) configureRevenueCat(session.user.id);
    });
    return () => {
      sub.data.subscription.unsubscribe();
    };
  }, []);

  if (!ready) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: palette.bg,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator color={palette.gold} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: palette.bg },
          headerTintColor: palette.ink,
          headerTitleStyle: { fontFamily: "PlayfairDisplay_700Bold" },
          contentStyle: { backgroundColor: palette.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen
          name="reading/[id]"
          options={{ title: "Your Palm" }}
        />
        <Stack.Screen
          name="invite/[slug]"
          options={{ title: "An invitation" }}
        />
        <Stack.Screen
          name="paywall"
          options={{ presentation: "modal", title: "" }}
        />
        <Stack.Screen name="settings" options={{ title: "Settings" }} />
      </Stack>
    </>
  );
}
