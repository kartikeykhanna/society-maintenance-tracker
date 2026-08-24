import type { Config } from "tailwindcss";

// Design language: "works order". The visual vocabulary is borrowed from
// building maintenance itself — ink-on-card job tickets, monospaced reference
// numbers, and hi-vis yellow reserved strictly for things that need attention.
// Hi-vis is never decorative: if it is yellow, something is overdue or is the
// primary action on the screen.

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#16181D",
        graphite: "#3F4450",
        concrete: "#767C88",
        hairline: "#DDE0E5",
        paper: "#F1F2F4",
        card: "#FFFFFF",
        hivis: { DEFAULT: "#F2C230", deep: "#B8871B", wash: "#FDF6E0" },
        open: { DEFAULT: "#B45309", wash: "#FDF1E3" },
        progress: { DEFAULT: "#1D4ED8", wash: "#EAF0FE" },
        resolved: { DEFAULT: "#15803D", wash: "#E8F5EC" },
        overdue: { DEFAULT: "#B91C1C", wash: "#FDECEC" },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      letterSpacing: { eyebrow: "0.14em" },
      borderRadius: { card: "10px" },
      boxShadow: {
        card: "0 1px 2px rgba(22,24,29,.05), 0 1px 12px rgba(22,24,29,.04)",
      },
      backgroundImage: {
        // The hazard stripe used on the left edge of overdue rows.
        hazard:
          "repeating-linear-gradient(135deg, #F2C230 0 6px, #16181D 6px 12px)",
      },
    },
  },
  plugins: [],
};
export default config;
