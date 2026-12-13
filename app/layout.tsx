import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import DemoKeys from "@/components/DemoKeys";
import BottomNav from "@/components/BottomNav";
import AuthGate from "@/components/AuthGate";

// Committed woff2 files (SIL OFL, see app/fonts/OFL.txt): builds work offline and in Docker.
// Three faces, chained in tailwind's font stack so each script falls through to its own face.
const latin = localFont({ src: "./fonts/noto-sans-devanagari-latin-wght-normal.woff2", weight: "100 900", variable: "--font-latin", display: "swap" });
const deva = localFont({ src: "./fonts/noto-sans-devanagari-devanagari-wght-normal.woff2", weight: "100 900", variable: "--font-deva", display: "swap" });
const serifLatin = localFont({ src: "./fonts/noto-serif-devanagari-latin-wght-normal.woff2", weight: "100 900", variable: "--font-serif-latin", display: "swap" });
const serifDeva = localFont({ src: "./fonts/noto-serif-devanagari-devanagari-wght-normal.woff2", weight: "100 900", variable: "--font-serif-deva", display: "swap" });
const beng = localFont({ src: "./fonts/noto-sans-bengali-bengali-wght-normal.woff2", weight: "100 900", variable: "--font-beng", display: "swap", preload: false });

export const metadata: Metadata = {
  title: "कामबही KaamBahi — your voice is your payslip",
  description: "Not a khata — a saboot. A voice-first work-evidence ledger for daily-wage workers.",
  appleWebApp: { title: "Diary", capable: true }, // neutral name on the home screen
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1b2447" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi" className={`${latin.variable} ${deva.variable} ${beng.variable} ${serifLatin.variable} ${serifDeva.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <DemoKeys />
        <AuthGate>{children}</AuthGate>
        <BottomNav />
      </body>
    </html>
  );
}
