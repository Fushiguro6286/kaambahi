"use client";
import { useEffect, useState } from "react";
import MicButton, { type MicState } from "@/components/MicButton";

const STEPS: { state: MicState; ms: number; hi: string; en: string }[] = [
  { state: "idle", ms: 2200, hi: "दबाकर रखिए और बोलिए", en: "Hold to talk" },
  { state: "listening", ms: 3800, hi: "आज Rathore ji की site पर साढ़े आठ घंटे, साढ़े पाँच सौ तय, ढाई सौ advance…", en: "Aaj Rathore ji ki site pe saade aath ghante, saade paanch sau tay…" },
  { state: "busy", ms: 1300, hi: "समझ रहा हूँ…", en: "Understanding…" },
  { state: "speaking", ms: 3600, hi: "आठ घंटे आधा, रेट साढ़े पाँच सौ, एडवांस ढाई सौ। सही है?", en: "8.5 hours, ₹550 a day, ₹250 advance. Is that right?" },
];

/** The orb from the app, driven by a looping script so visitors see every state without needing a microphone. */
export default function HeroOrb() {
  const [i, setI] = useState(0);
  const [level, setLevel] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setI((n) => (n + 1) % STEPS.length), STEPS[i].ms);
    return () => clearTimeout(t);
  }, [i]);
  useEffect(() => {
    if (STEPS[i].state !== "listening") return setLevel(0);
    let raf = 0;
    const tick = (t: number) => {
      setLevel(Math.max(0.08, Math.min(1, 0.45 + Math.sin(t / 130) * 0.3 + Math.sin(t / 47) * 0.2)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [i]);
  const s = STEPS[i];
  return (
    <div className="flex flex-col items-center">
      <div className="pointer-events-none origin-top scale-[0.82] sm:scale-90" aria-hidden>
        <MicButton state={s.state} level={level} onPressStart={() => undefined} onPressEnd={() => undefined} />
      </div>
      <div className="-mt-10 w-full rounded-2xl border border-gray-200 bg-white p-3 text-left shadow-paper" aria-live="off">
        <p key={i} className="font-serif text-[0.95rem] leading-snug text-ink" style={{ animation: "rise .45s both" }}>{s.hi}</p>
        <p className="mt-1 text-[0.65rem] text-gray-500">{s.en}</p>
      </div>
    </div>
  );
}
