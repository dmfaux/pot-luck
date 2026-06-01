import type { Config } from "tailwindcss";

/**
 * Tailwind theme for Pot Luck.
 * The "stadium night" palette: deep navy pitch, electric-lime energy,
 * gold for winners, and a 12-colour rainbow for groups A–L.
 */
const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        pitch: {
          DEFAULT: "#0a0e1a",
          900: "#0a0e1a",
          800: "#0d1424",
          700: "#121a2e",
          600: "#1a2440",
          500: "#243154",
        },
        lime: {
          DEFAULT: "#C8FF3C",
          glow: "#d6ff6b",
        },
        gold: "#FFD24A",
        spoon: "#FF6B6B",
        // Group colours A → L, evenly spaced around the hue wheel.
        group: {
          A: "#F43F5E",
          B: "#FB923C",
          C: "#FBBF24",
          D: "#A3E635",
          E: "#4ADE80",
          F: "#2DD4BF",
          G: "#22D3EE",
          H: "#38BDF8",
          I: "#60A5FA",
          J: "#818CF8",
          K: "#A78BFA",
          L: "#E879F9",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 24px -4px rgba(200, 255, 60, 0.45)",
        card: "0 8px 30px -12px rgba(0, 0, 0, 0.6)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.4s ease-out both",
      },
    },
  },
  plugins: [],
};

export default config;
