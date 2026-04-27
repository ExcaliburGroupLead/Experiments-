import React from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { palette } from "../lib/theme";

interface Props {
  children: React.ReactNode;
}

export function MysticalBackground({ children }: Props) {
  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }}>
      <Svg
        height="100%"
        width="100%"
        style={{ position: "absolute", inset: 0 }}
        pointerEvents="none"
      >
        <Defs>
          <RadialGradient id="g" cx="50%" cy="0%" r="80%">
            <Stop offset="0%" stopColor={palette.accentDim} stopOpacity="0.5" />
            <Stop offset="100%" stopColor={palette.bg} stopOpacity="1" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#g)" />
        {Array.from({ length: 24 }).map((_, i) => (
          <Circle
            key={i}
            cx={`${(i * 73) % 100}%`}
            cy={`${(i * 41) % 100}%`}
            r={(i % 3) + 0.5}
            fill={palette.gold}
            opacity={0.18}
          />
        ))}
      </Svg>
      {children}
    </View>
  );
}
