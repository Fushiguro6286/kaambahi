"use client";
import { LOCALES, useLocale } from "@/lib/i18n";

/**
 * Language switch. "pills" shows all four names; "compact" shows a short tab strip for tight headers.
 * Choosing a language also changes the microphone language and the voice that reads back.
 */
export default function LanguagePicker({ variant = "pills", tone = "light" }: { variant?: "pills" | "compact"; tone?: "light" | "dark" }) {
  const [locale, setLocale] = useLocale();
  const idx = LOCALES.findIndex((l) => l.code === locale);
  const dark = tone === "dark";
  return (
    <div
      role="radiogroup"
      aria-label="भाषा · Language"
      className={`lang-switch ${variant === "compact" ? "lang-compact" : ""} ${dark ? "lang-dark" : ""}`}
      style={{ ["--i" as string]: idx, ["--n" as string]: LOCALES.length }}
    >
      <span className="lang-thumb" aria-hidden />
      {LOCALES.map((l) => (
        <button
          key={l.code}
          type="button"
          role="radio"
          aria-checked={l.code === locale}
          lang={l.code}
          onClick={() => setLocale(l.code)}
          className={`lang-opt ${l.code === locale ? "lang-on" : ""}`}
          title={l.en}
        >
          {l.native}
        </button>
      ))}
    </div>
  );
}
