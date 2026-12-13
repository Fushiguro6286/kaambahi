"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Calendar from "@/components/Calendar";
import EntryCard from "@/components/EntryCard";
import { serverVoice, useProviders } from "@/components/ProviderBadge";
import { dayStatuses, live, loadEntries, totals, type Entry } from "@/lib/ledger";
import { formatINR } from "@/lib/numbers";
import { readBack } from "@/lib/phrases";
import { speak } from "@/lib/voice";
import { playVoice } from "@/lib/audiostore";

export default function LedgerPage() {
  const providers = useProviders();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [month, setMonth] = useState(() => new Date());
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => setEntries(loadEntries()), []);

  const statuses = useMemo(() => dayStatuses(entries ?? []), [entries]);
  const t = useMemo(() => totals(entries ?? []), [entries]);
  const dayEntries = live(entries ?? []).filter((e) => e.date === selected);

  if (!entries) return <main className="mx-auto min-h-screen max-w-md p-4" />;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-4 pb-10">
      <header className="flex items-center justify-between">
        <Link href="/" className="rounded-full bg-white px-4 py-2 text-lg shadow" aria-label="वापस (back)">‹ 🏠</Link>
        <h1 className="text-2xl font-bold">📒 खाता (Ledger)</h1>
        <span className="w-12" />
      </header>

      <section className="grid grid-cols-2 gap-2 text-center">
        {[
          ["📅 दिन", String(t.days), ""],
          ["💰 कमाई", `₹${formatINR(t.earned)}`, ""],
          ["✅ मिला", `₹${formatINR(t.received)}`, "text-green-700"],
          ["⏳ बाकी", `₹${formatINR(t.owed)}`, "text-red-600"],
        ].map(([label, value, color]) => (
          <div key={label} className="rounded-2xl bg-white p-3 shadow">
            <p className="text-xs text-gray-500">{label}</p>
            <p className={`text-2xl font-bold ${color}`}>{value}</p>
          </div>
        ))}
      </section>

      <Calendar
        month={month}
        statuses={statuses}
        selected={selected}
        onSelect={setSelected}
        onMonthChange={(d) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + d, 1))}
      />

      {selected &&
        (dayEntries.length ? (
          dayEntries.map((e) => (
            <EntryCard
              key={e.id}
              fields={e}
              entry={e}
              onPlay={() => void speak(readBack(e, "hi"), { server: serverVoice(providers) })}
              onPlayVoice={e.audio_sha256 ? () => void playVoice(e.id, `/audio/seed/${e.id}.webm`) : undefined}
            />
          ))
        ) : (
          <p className="rounded-2xl bg-white p-4 text-center text-gray-500 shadow">⚪ {selected} — कुछ दर्ज नहीं</p>
        ))}

      {!entries.length && (
        <p className="text-center text-gray-600">
          अभी कोई एंट्री नहीं। <Link href="/" className="text-sky-800 underline">🎤 बोलकर जोड़िए</Link>
        </p>
      )}
    </main>
  );
}
