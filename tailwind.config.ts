import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F3F6F7",
        ink: "#0F1E26",
        muted: "#4A5A63",
        line: "#D7E0E4",
        teal: {
          50: "#ECF8FA",
          100: "#D3EFF4",
          600: "#0B7C93",
          700: "#0E6F84",
          800: "#0B5566",
          900: "#083F4C",
        },
        warn: { 50: "#FEF6E7", 200: "#F8DDA8", 800: "#8A4B06" },
        ok: { 50: "#EAF7F0", 700: "#1F7A4D" },
        stop: { 50: "#FDEEEE", 700: "#B42318" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      keyframes: {
        rise: { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } },
      },
      animation: { rise: "rise 240ms ease-out both" },
    },
  },
  plugins: [],
};

export default config;
