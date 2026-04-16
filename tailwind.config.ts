import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "var(--font-geist-sans)",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
      },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        surface: "var(--surface)",
        brand: {
          DEFAULT: "#000435",
          hover: "#020821",
          soft: "#E4E7FF",
          muted: "#C7CEFF",
          dark: "#000111",
        },
        accent: {
          DEFAULT: "#22D3EE", // electric cyan
          hover: "#06B6D4",
          soft: "#CFFAFE",
          muted: "#A5F3FC",
          dark: "#155E75",
        },
        pop: {
          mint: "#2EF2C6",
          lilac: "#60A5FA",
          lemon: "#A3E635",
        },
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 24px rgba(15, 23, 42, 0.06)",
        "card-hover":
          "0 2px 4px rgba(15, 23, 42, 0.04), 0 8px 32px rgba(15, 23, 42, 0.08)",
      },
      keyframes: {
        progressPulse: {
          "0%, 100%": { backgroundColor: "#0B1220", opacity: "0.92" },
          "50%": { backgroundColor: "#22D3EE", opacity: "1" },
        },
        floaty: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "0% 50%" },
          "100%": { backgroundPosition: "100% 50%" },
        },
      },
      animation: {
        "progress-pulse": "progressPulse 0.85s ease-in-out infinite",
        floaty: "floaty 3.2s ease-in-out infinite",
        shimmer: "shimmer 2.6s ease-in-out infinite alternate",
      },
    },
  },
  plugins: [],
};
export default config;
