import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["var(--font-latin)", "var(--font-deva)", "var(--font-beng)", "system-ui", "sans-serif"] },
      colors: { ink: "#1f2937", saffron: "#f97316", leaf: "#16a34a" },
    },
  },
  plugins: [],
};
export default config;
