export const palette = {
  bg: "#0b0618",
  bgElevated: "#1a0b2e",
  bgCard: "#23123d",
  ink: "#f5efe6",
  inkDim: "#bdb0c9",
  inkFaint: "#7d6f8a",
  gold: "#d4af37",
  goldSoft: "#e8c876",
  accent: "#8a5cf6",
  accentDim: "#5b3aa8",
  danger: "#ef4444",
  border: "rgba(212,175,55,0.25)",
  overlay: "rgba(11,6,24,0.72)",
} as const;

export type PaletteKey = keyof typeof palette;

export const typography = {
  display: "PlayfairDisplay_700Bold",
  serif: "PlayfairDisplay_400Regular",
  sans: "Inter_400Regular",
  sansMedium: "Inter_500Medium",
  sansBold: "Inter_700Bold",
} as const;

export const radii = {
  sm: 8,
  md: 14,
  lg: 22,
  xl: 32,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;
