/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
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
      },
      fontFamily: {
        display: ["PlayfairDisplay_700Bold"],
        serif: ["PlayfairDisplay_400Regular"],
        sans: ["Inter_400Regular"],
      },
    },
  },
  plugins: [],
};
