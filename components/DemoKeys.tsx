"use client";

import { useEffect, useState } from "react";
import { isLocalhost, tamperDay47 } from "@/lib/demo";
import { loadWorker } from "@/lib/ledger";
import { loadDemo } from "@/lib/seed";
import { tts } from "@/lib/voice";

/** Demo hotkeys, localhost + demo data only. R reset seed, T tamper day 47, F cached audio only, 1–4 backup videos. (H, the HUD, lives on the home page.) */
export default function DemoKeys() {
  const [cached, setCached] = useState(false);
  const [beat, setBeat] = useState<number | null>(null);
  const [beatMissing, setBeatMissing] = useState(false);

  useEffect(() => {
    if (!isLocalhost()) return;
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") return setBeat(null);
      if (!loadWorker()?.demo) return;
      if (document.querySelector("[data-keypad]")) return; // a PIN is being entered: digits must never open a demo video
      const k = e.key.toLowerCase();
      if (k === "t") tamperDay47();
      else if (k === "r") void loadDemo().then(() => location.reload());
      else if (k === "f") setCached((tts.forceCached = !tts.forceCached));
      else if (["1", "2", "3", "4"].includes(k)) {
        setBeatMissing(false);
        setBeat(Number(k));
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  return (
    <>
      {cached && (
        <p className="fixed bottom-2 right-2 z-50 rounded-full bg-black/80 px-3 py-1 text-xs font-bold text-amber-300 print:hidden">F · cached / browser voice only</p>
      )}
      {beat !== null && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black print:hidden" onClick={() => setBeat(null)}>
          {beatMissing ? (
            <p className="text-lg text-white">public/backup/beat{beat}.mp4 नहीं मिला (file missing) · Esc</p>
          ) : (
            <video key={beat} src={`/backup/beat${beat}.mp4`} autoPlay controls className="max-h-full max-w-full" onError={() => setBeatMissing(true)} onEnded={() => setBeat(null)} />
          )}
        </div>
      )}
    </>
  );
}
