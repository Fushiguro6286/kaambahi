"use client";

import { useEffect, useState } from "react";

export interface Providers {
  sarvam: boolean;
  openai: boolean;
}

export function useProviders(): Providers {
  const [status, setStatus] = useState<Providers>({ sarvam: false, openai: false });
  useEffect(() => {
    fetch("/api/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((s: Providers | null) => s && setStatus({ sarvam: !!s.sarvam, openai: !!s.openai }))
      .catch(() => undefined); // offline -> stay in no-key mode
  }, []);
  return status;
}

export default function ProviderBadge({ status }: { status: Providers }) {
  return (
    <div className="flex flex-col items-end gap-1 text-[10px] leading-tight">
      <span className={`rounded-full px-2 py-0.5 ${status.sarvam ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"}`}>
        {status.sarvam ? "🔊 Sarvam voice" : "Sarvam key not set — using browser voice"}
      </span>
      <span className={`rounded-full px-2 py-0.5 ${status.openai ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"}`}>
        {status.openai ? "🧠 LLM extraction" : "OpenAI key not set — using rule-based extractor"}
      </span>
    </div>
  );
}
