"use client";

import { useEffect, useState } from "react";

export interface Providers {
  sarvam: boolean;
  openai: boolean;
  elevenlabs: boolean;
}

/** True when the server can speak (ElevenLabs Hindi or Sarvam); otherwise the browser voice is used. */
export const serverVoice = (p: Providers) => p.elevenlabs || p.sarvam;

export function useProviders(): Providers {
  const [status, setStatus] = useState<Providers>({ sarvam: false, openai: false, elevenlabs: false });
  useEffect(() => {
    fetch("/api/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((s: Partial<Providers> | null) => s && setStatus({ sarvam: !!s.sarvam, openai: !!s.openai, elevenlabs: !!s.elevenlabs }))
      .catch(() => undefined); // offline -> stay in no-key mode
  }, []);
  return status;
}

function Dot({ ok, label, title }: { ok: boolean; label: string; title: string }) {
  return (
    <span title={title} aria-label={title} className="flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-gray-600">
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-green-600 shadow-[0_0_6px_#2f6b4f]" : "bg-amber-400"}`} />
      {label}
    </span>
  );
}
export default function ProviderBadge({ status }: { status: Providers }) {
  const voice = status.elevenlabs ? "🔊 ElevenLabs Hindi voice" : status.sarvam ? "🔊 Sarvam voice" : "Voice key not set — using browser voice";
  return (
    <div className="flex gap-1">
      <Dot ok={serverVoice(status)} label={serverVoice(status) ? "voice" : "browser voice"} title={voice} />
      <Dot ok={status.sarvam} label={status.sarvam ? "Sarvam" : "browser STT"} title={status.sarvam ? "Sarvam speech-to-text" : "Sarvam key not set — using browser speech-to-text"} />
      <Dot ok={status.openai} label={status.openai ? "LLM" : "rules"} title={status.openai ? "LLM extraction" : "OpenAI key not set — using rule-based extractor"} />
    </div>
  );
}