"use client";

import { COST_INR } from "@/lib/config";

export interface HudMetrics {
  releaseToAudioMs: number | null;
  sttMs: number | null;
  ttsMs: number | null;
  provider: string;
  audioSeconds: number; // sent to server STT for the last entry
  ttsChars: number; // sent to server TTS for the last entry
}

/** Latency HUD (key H). Cost is an estimate from public list prices, not billing. */
export default function Hud({ m }: { m: HudMetrics }) {
  const cost = m.audioSeconds * COST_INR.sttPerSecond + m.ttsChars * COST_INR.ttsPerChar;
  return (
    <div className="fixed bottom-2 left-2 z-50 rounded-xl bg-black/80 p-2 font-mono text-[11px] leading-tight text-green-300 print:hidden">
      <p>release→first audio: {m.releaseToAudioMs ?? "—"} ms {m.releaseToAudioMs !== null && (m.releaseToAudioMs <= 1500 ? "✓" : "✗ >1.5s")}</p>
      <p>STT: {m.sttMs ?? "—"} ms · TTS: {m.ttsMs ?? "—"} ms</p>
      <p>voice: {m.provider}</p>
      <p>≈ ₹{cost.toFixed(2)} / entry (est.)</p>
    </div>
  );
}
