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

const on = "bg-green-100 text-green-800";
const off = "bg-gray-100 text-gray-600";

export default function ProviderBadge({ status }: { status: Providers }) {
  const voice = status.elevenlabs ? "🔊 ElevenLabs Hindi voice" : status.sarvam ? "🔊 Sarvam voice" : "Voice key not set — using browser voice";
  return (
    <div className="flex flex-col items-end gap-1 text-[10px] leading-tight">
      <span className={`rounded-full px-2 py-0.5 ${serverVoice(status) ? on : off}`}>{voice}</span>
      <span className={`rounded-full px-2 py-0.5 ${status.sarvam ? on : off}`}>
        {status.sarvam ? "🎙 Sarvam speech-to-text" : "Sarvam key not set — using browser speech-to-text"}
      </span>
      <span className={`rounded-full px-2 py-0.5 ${status.openai ? on : off}`}>
        {status.openai ? "🧠 LLM extraction" : "OpenAI key not set — using rule-based extractor"}
      </span>
    </div>
  );
}
