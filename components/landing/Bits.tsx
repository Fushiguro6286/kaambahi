"use client";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, MicIcon, SpeakerIcon } from "@/components/Icons";
import { LOCALES, type Locale } from "@/lib/i18n";
import { landText, SAMPLES, SITE_LANGS, useSiteLang, type LandKey } from "@/lib/landing-i18n";

/** Text in the visitor's site language. */
export function S({ k }: { k: LandKey }) {
  const [lang] = useSiteLang();
  return <>{landText(k, lang)}</>;
}

export function SiteLangPicker({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [lang, set] = useSiteLang();
  const idx = SITE_LANGS.findIndex((l) => l.code === lang);
  return (
    <div role="radiogroup" aria-label="Language" className={`lang-switch lang-compact ${tone === "dark" ? "lang-dark" : ""}`} style={{ ["--i" as string]: idx, ["--n" as string]: SITE_LANGS.length }}>
      <span className="lang-thumb" aria-hidden />
      {SITE_LANGS.map((l) => (
        <button key={l.code} type="button" role="radio" aria-checked={l.code === lang} lang={l.code} onClick={() => set(l.code)} className={`lang-opt ${l.code === lang ? "lang-on" : ""}`}>
          {l.native}
        </button>
      ))}
    </div>
  );
}

/** Link into the app that opens it in the language the visitor chose. */
export function AppLink({ base, demo, className, style, children }: { base: string; demo?: boolean; className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const [lang] = useSiteLang();
  const q = [demo ? "demo=1" : "", lang !== "en" ? `lang=${lang}` : ""].filter(Boolean).join("&");
  return (
    <a href={q ? `${base}/?${q}` : base} className={className} style={style}>
      {children}
    </a>
  );
}

/** Counts up to `to` once it scrolls into view. Shows the final number straight away if motion is reduced. */
export function CountUp({ to, decimals = 0, duration = 1400 }: { to: number; decimals?: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(to); // the real number first, so crawlers and no-JS readers never see 0
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setV(0);
    let raf = 0;
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const p = Math.min((t - t0) / duration, 1);
        setV(to * (1 - Math.pow(1 - p, 3)));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to, duration]);
  return <span ref={ref}>{v.toFixed(decimals)}</span>;
}

/** Four tabs, one per language: what the worker says, what the app understood, what it reads back. */
export function LanguageShowcase() {
  const [lang] = useSiteLang();
  const [tab, setTab] = useState<Locale>("hi");
  useEffect(() => {
    if (lang !== "en") setTab(lang);
  }, [lang]);
  const s = SAMPLES[tab];
  const L = (k: LandKey) => landText(k, lang);
  return (
    <div className="mx-auto max-w-3xl">
      <div role="tablist" aria-label="Languages" className="mb-6 flex flex-wrap justify-center gap-2">
        {LOCALES.map((l) => (
          <button key={l.code} type="button" role="tab" aria-selected={tab === l.code} onClick={() => setTab(l.code)} className={`showcase-tab ${tab === l.code ? "showcase-tab-on" : ""}`} lang={l.code}>
            {l.native} <span className="text-[0.65rem] font-semibold opacity-70">{l.en}</span>
          </button>
        ))}
      </div>
      <div key={tab} className="space-y-4 rounded-3xl bg-white p-5 sm:p-7" style={{ animation: "rise .45s both" }} lang={tab}>
        <div className="flex gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-saffron text-white"><MicIcon className="h-5 w-5" /></span>
          <div>
            <p className="text-[0.65rem] font-bold uppercase tracking-widest text-gray-500">{L("youSay")}</p>
            <p className="font-serif text-xl font-bold leading-snug text-ink sm:text-2xl">{s.say}</p>
          </div>
        </div>
        <div className="flex gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-green-600 text-white"><CheckIcon className="h-5 w-5" /></span>
          <div>
            <p className="text-[0.65rem] font-bold uppercase tracking-widest text-gray-500">{L("appHears")}</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {s.chips.map((c) => <span key={c} className="-rotate-1 rounded-md border border-green-700/40 bg-green-100 px-2.5 py-1 font-serif text-sm font-bold text-green-900 shadow-[0_2px_0_rgba(47,107,79,.35)]">{c}</span>)}
            </div>
          </div>
        </div>
        <div className="flex gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sky-800 text-white"><SpeakerIcon className="h-5 w-5" /></span>
          <div>
            <p className="text-[0.65rem] font-bold uppercase tracking-widest text-gray-500">{L("appReads")}</p>
            <p className="font-serif text-lg font-semibold text-sky-800">{s.read}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
