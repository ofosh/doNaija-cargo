/**
 * Same design tokens as the Expo app's tailwind.config.js / src/theme.
 * Type scale (text-largeTitle, text-headline, …) mirrors src/theme/typography.ts.
 */
const typography = {
  largeTitle: ["30px", { lineHeight: "36px", letterSpacing: "-0.4px" }],
  title: ["22px", { lineHeight: "28px", letterSpacing: "-0.3px" }],
  headline: ["16px", { lineHeight: "21px", letterSpacing: "-0.2px" }],
  body: ["16px", { lineHeight: "22px", letterSpacing: "0px" }],
  callout: ["14px", { lineHeight: "19px", letterSpacing: "0px" }],
  subhead: ["13px", { lineHeight: "18px", letterSpacing: "0px" }],
  footnote: ["12px", { lineHeight: "16px", letterSpacing: "0px" }],
  caption: ["11px", { lineHeight: "14px", letterSpacing: "0.1px" }],
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      screens: { desk: "900px" },
      colors: {
        brand: { DEFAULT: "#1B4332", dark: "#132D22" },
        ink: "#111827",
        body: "#374151",
        // Darkened from #8A9A92 to clear WCAG AA 4.5:1 on white.
        muted: "#697971",
        placeholder: "#99A1AF",
        surface: "#F3F5F4",
        border: "#E5E7EB",
        "border-brand": "rgba(27,67,50,0.14)",
        apple: "#111827",
        navy: "#1e3a5f",
        danger: "#DC2626",
      },
      fontSize: typography,
      fontFamily: {
        sans: ["Outfit", "system-ui", "sans-serif"],
      },
      borderRadius: {
        xl: "14px",
      },
      keyframes: {
        pulseRing: {
          "0%": { transform: "scale(0.3)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "0" },
        },
        bob: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-5px)" },
        },
        drift: {
          "0%, 100%": { transform: "translateX(0)" },
          "50%": { transform: "translateX(6px)" },
        },
        sheetUp: {
          "0%": { transform: "translateY(24px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        progress: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(0)" },
        },
      },
      animation: {
        "pulse-ring": "pulseRing 1.6s cubic-bezier(0, 0, 0.2, 1) infinite",
        bob: "bob 1.8s ease-in-out infinite",
        drift: "drift 2.8s ease-in-out infinite",
        "sheet-up": "sheetUp 220ms ease-out",
        "fade-in": "fadeIn 200ms ease-out",
        progress: "progress 1.8s ease-out forwards",
      },
    },
  },
  plugins: [
    // `font-outfit-semibold` etc., so class names read like the original app.
    ({ addUtilities }) => {
      const weights = { "": 400, "-medium": 500, "-semibold": 600, "-bold": 700, "-extrabold": 800, "-black": 900 };
      addUtilities(
        Object.fromEntries(
          Object.entries(weights).map(([suffix, weight]) => [
            `.font-outfit${suffix}`,
            { fontFamily: "Outfit, system-ui, sans-serif", fontWeight: String(weight) },
          ]),
        ),
      );
    },
  ],
};
