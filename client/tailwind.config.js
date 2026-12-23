/** MELA design tokens (taken from the Figma export). */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#4F46E5", dark: "#4338CA", soft: "#EEF0FF", ring: "#6C63F0" },
        ink: { DEFAULT: "#111827", soft: "#4B5563", muted: "#6B7280" },
        navy: { DEFAULT: "#11141D", line: "#1F2430" },   // admin sidebar / dark panels
        surface: { DEFAULT: "#FFFFFF", alt: "#F8F9FB", field: "#F8F9FB" },
        line: "#E5E7EB",
        ok: { DEFAULT: "#0F6B3F", soft: "#E3F5EB" },
        warn: { DEFAULT: "#92400E", soft: "#FDF1C8" },
        bad: { DEFAULT: "#B42318", soft: "#FDE8E8" },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Plus Jakarta Sans", "Inter", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      borderRadius: { xl2: "20px" },
      boxShadow: { card: "0 1px 2px rgba(17,24,39,0.04)", pop: "0 12px 32px rgba(17,24,39,0.12)" },
    },
  },
  plugins: [],
};
