import type { Config } from "tailwindcss";
/**
 * Bahi-khata palette. Existing utility names (sky, emerald, orange, amber, red, gray) are remapped so every screen
 * picks up the ledger look: indigo ink, peepal green, vermilion, turmeric, warm paper greys.
 */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-latin)", "var(--font-deva)", "var(--font-beng)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif-latin)", "var(--font-serif-deva)", "var(--font-latin)", "var(--font-deva)", "serif"],
      },
      colors: {
        white: "#fffcf4", // card paper
        ink: "#1b2447",
        saffron: "#c8321e", // vermilion seal (kept name: used across pages)
        leaf: "#2f6b4f",
        paper: { DEFAULT: "#f4ecda", deep: "#eadfc5", line: "#d9cba8" },
        gray: {
          50: "#f8f2e4", 100: "#efe6d1", 200: "#ddd0b3", 300: "#c5b693", 400: "#9d9072",
          500: "#7a6f57", 600: "#5f563f", 700: "#453e2d", 800: "#2d281d", 900: "#1b1810",
        },
        sky: { // indigo ink
          50: "#eceef8", 100: "#d9ddf0", 200: "#b5bde0", 300: "#8a96cb", 400: "#5f6eb0",
          500: "#3f4f96", 600: "#2d3a7a", 700: "#222d61", 800: "#1b2447", 900: "#141a35",
        },
        emerald: { // peepal green
          50: "#eaf3ec", 100: "#d2e6d8", 200: "#a5cdb1", 300: "#76b08a", 400: "#4a9267",
          500: "#2f6b4f", 600: "#2a6148", 700: "#22503b", 800: "#1b402f", 900: "#143023",
        },
        green: {
          50: "#eaf3ec", 100: "#d6e8dc", 200: "#a5cdb1", 300: "#76b08a", 400: "#4a9267",
          500: "#3b7d58", 600: "#2f6b4f", 700: "#25573f", 800: "#1b402f", 900: "#143023",
        },
        amber: { // turmeric
          50: "#fdf5dc", 100: "#faeab2", 200: "#f3d56e", 300: "#e9bd3a", 400: "#d9a31c",
          500: "#c48a10", 600: "#a8700b", 700: "#865809", 800: "#654309", 900: "#463006",
        },
        orange: {
          50: "#fcefe6", 100: "#f8dcc8", 200: "#f0b995", 300: "#e8935f", 400: "#dd7036",
          500: "#cf5622", 600: "#b8441a", 700: "#933515", 800: "#702913", 900: "#4d1c0e",
        },
        red: { // vermilion / sindoor
          50: "#fbebe7", 100: "#f6d3cb", 200: "#eca89b", 300: "#e07b69", 400: "#d4533c",
          500: "#c8321e", 600: "#b02a18", 700: "#8f2213", 800: "#6e1a0f", 900: "#4b120a",
        },
      },
      boxShadow: {
        paper: "0 1px 0 rgba(255,255,255,.7) inset, 0 1px 2px rgba(60,40,10,.12), 0 8px 24px -10px rgba(60,40,10,.25)",
      },
    },
  },
  plugins: [],
};
export default config;
