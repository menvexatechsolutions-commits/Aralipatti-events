import type { Config } from "tailwindcss";

/**
 * Tokens taken from the prototype screens.
 * Every screen is built from these; no raw hex values in components.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: "#FBF3E6",
        card: "#FFFFFF",
        line: "#EBDCC4",
        "line-soft": "#F3E9D8",
        field: "#FDFAF4",
        maroon: "#8E2420",
        "maroon-deep": "#7E1F1C",
        "maroon-dark": "#6B1A17",
        gold: "#C98A20",
        "gold-soft": "#D9A528",
        "gold-pale": "#E7B65C",
        ink: "#2B211C",
        muted: "#6B584B",
        green: "#2A6B45",
        "green-pale": "#EAF3EC",
        tint: "#F5E8D2",
        "tint-warm": "#FAF4E8",
        quiet: "#EFE7DA",
        silver: "#D3CCC0",
        bronze: "#CE9E76",
        "field-line": "#E2CFB2",
        /* Added for the home screens: maroon and gold alone made every
           screen one temperature, so nine tiles read as one block. */
        "gold-warm": "#F6D7A8",
        indigo: "#28506B",
        "indigo-pale": "#E3EDF3",
        turmeric: "#E8A33D",
        "rose-pale": "#F7E4E1",
        "gold-tint": "#FAEBCF",
      },
      fontFamily: {
        tamil: ["var(--font-tamil)", "var(--font-latin)", "sans-serif"],
        latin: ["var(--font-latin)", "sans-serif"],
      },
      borderRadius: {
        field: "11px",
        btn: "13px",
        card: "14px",
        tile: "16px",
      },
      minHeight: {
        tap: "48px",
      },

    },
  },
  plugins: [],
};

export default config;
