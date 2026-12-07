import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        paper: "rgb(var(--paper) / <alpha-value>)",
        panel: "rgb(var(--panel) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        accent: "rgb(var(--accent) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["var(--font-ui)", "system-ui", "sans-serif"],
        mono: ["var(--font-plex-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(15,23,42,0.05), 0 8px 24px -8px rgba(15,23,42,0.12)",
        lift: "0 2px 4px rgba(15,23,42,0.06), 0 18px 40px -12px rgba(15,23,42,0.25)",
        glow: "0 1px 0 rgba(255,255,255,0.25) inset, 0 8px 20px -6px rgba(37,99,235,0.55)",
      },
    },
  },
  plugins: [],
};
export default config;
