import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: "oklch(55% 0.16 265)",
          lt: "oklch(92% 0.04 265)",
          hv: "oklch(50% 0.18 265)",
        },
        success: {
          DEFAULT: "oklch(62% 0.18 145)",
          bg: "oklch(94% 0.04 145)",
        },
        warning: {
          DEFAULT: "oklch(68% 0.16 80)",
          bg: "oklch(94% 0.05 80)",
        },
        danger: {
          DEFAULT: "oklch(55% 0.18 20)",
          bg: "oklch(94% 0.03 20)",
        },
      },
      fontFamily: {
        display: [
          "'SF Pro Display'",
          "-apple-system",
          "BlinkMacSystemFont",
          "system-ui",
          "sans-serif",
        ],
        body: [
          "-apple-system",
          "BlinkMacSystemFont",
          "'SF Pro Text'",
          "'Segoe UI'",
          "system-ui",
          "sans-serif",
        ],
        mono: [
          "'SF Mono'",
          "'JetBrains Mono'",
          "ui-monospace",
          "Menlo",
          "monospace",
        ],
      },
      borderRadius: {
        sm: "8px",
        md: "12px",
        lg: "16px",
      },
    },
  },
  plugins: [],
};

export default config;
