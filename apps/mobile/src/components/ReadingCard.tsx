import React from "react";
import { Text, View } from "react-native";
import { palette, radii, spacing } from "../lib/theme";

interface Props {
  eyebrow?: string;
  title: string;
  body: string;
  qualities?: string[];
  locked?: boolean;
  onUnlock?: () => void;
}

export function ReadingCard({
  eyebrow,
  title,
  body,
  qualities,
  locked,
  onUnlock,
}: Props) {
  return (
    <View
      style={{
        backgroundColor: palette.bgCard,
        borderRadius: radii.lg,
        padding: spacing.lg,
        borderWidth: 1,
        borderColor: palette.border,
        marginBottom: spacing.md,
        overflow: "hidden",
      }}
    >
      {eyebrow ? (
        <Text
          style={{
            color: palette.gold,
            letterSpacing: 3,
            fontSize: 12,
            textTransform: "uppercase",
            marginBottom: 8,
          }}
        >
          {eyebrow}
        </Text>
      ) : null}
      <Text
        style={{
          color: palette.ink,
          fontSize: 26,
          marginBottom: 12,
          fontFamily: "PlayfairDisplay_700Bold",
        }}
      >
        {title}
      </Text>
      {qualities && qualities.length > 0 ? (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            marginBottom: 14,
            gap: 8,
          }}
        >
          {qualities.map((q) => (
            <View
              key={q}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 999,
                backgroundColor: palette.bgElevated,
                borderWidth: 1,
                borderColor: palette.border,
              }}
            >
              <Text style={{ color: palette.inkDim, fontSize: 12 }}>{q}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Text
        style={{
          color: locked ? palette.inkFaint : palette.inkDim,
          fontSize: 16,
          lineHeight: 24,
        }}
      >
        {locked ? "Hidden behind the veil. Unlock to reveal." : body}
      </Text>
      {locked ? (
        <Text
          onPress={onUnlock}
          style={{
            marginTop: 14,
            color: palette.gold,
            fontWeight: "600",
            letterSpacing: 1,
          }}
        >
          Unlock →
        </Text>
      ) : null}
    </View>
  );
}
