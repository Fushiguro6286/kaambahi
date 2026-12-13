"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Calendar from "@/components/Calendar";
import EntryCard from "@/components/EntryCard";
import { serverVoice, useProviders } from "@/components/ProviderBadge";
import { useT } from "@/lib/i18n";
import AnimatedNumber from "@/components/AnimatedNumber";
import { dayStatuses, live, loadEntries, loadWorker, totals, type Entry } from "@/lib/ledger";
import { formatINR } from "@/lib/numbers";
import { readBack } from "@/lib/phrases";
import { speak } from "@/lib/voice";
import { playVoice } from "@/lib/audiostore";
import { BAND_LABEL, bandOf } from "@/lib/bands";
import { checkIntegrity } from "@/lib/integrity";
import DemoStamp from "@/components/DemoStamp";
import { activeProfileId, forProfile, loadProfiles } from "@/lib/profiles";

export default function LedgerPage() {
  const tx = useT();
  const providers = useProviders();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [month, setMonth] = useState(() => new Date());
  const [selected, setSelected] = useState<string | null>(null);

  const [tampered, setTampered] = useState<Map<string, string | null>>(new Map());

  // every load: re-check hashes and receipts; T (localhost demo) fires kaambahi:changed
  useEffect(() => {
    const load = () => {
      const all = loadEntries();
      setEntries(forProfile(all, activeProfileId()));
      void checkIntegrity(all).then((bad) => {
        setTampered(bad);
        const first = all.find((e) => bad.has(e.id));
        if (first) {
          setSelected(first.date);
          setMonth(new Date(Number(first.date.slice(0, 4)), Number(first.date.slice(5, 7)) - 1, 1));
        }
      });
    };
    load();
    window.addEventListener("kaambahi:changed", load);
    return () => window.removeEventListener("kaambahi:changed", load);
  }, []);
  const tamperedDates = useMemo(() => new Set((entries ?? []).filter((e) => tampered.has(e.id)).map((e) => e.date)), [entries, tampered]);

  const statuses = useMemo(() => dayStatuses(entries ?? []), [entries]);
  const t = useMemo(() => totals(entries ?? []), [entries]);
  const dayEntries = live(entries ?? []).filter((e) => e.date === selected);

  if (!entries) return <main className="mx-auto min-h-screen max-w-md p-4" />;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-4 pb-10">
      {loadWorker()?.demo && <DemoStamp corner />}
      <header className="flex items-center justify-between">
        <Link href="/" className="chip-link !px-4 !py-2" aria-label="वापस (back)">‹ <span className="text-sm">{tx("home")}</span></Link>
        <h1 className="text-center font-serif text-2xl font-extrabold text-ink">
          {tx("ledger")} <span className="text-base font-semibold text-gray-500">Ledger</span>
          {activeProfileId() !== "p1" && <span className="block text-sm font-semibold text-gray-600">{loadProfiles().find((p) => p.id === activeProfileId())?.name}</span>}
        </h1>
        <span className="w-12" />
      </header>

      <section className="grid grid-cols-2 gap-2 text-center">
        {[
          [`${tx("days")} · days`, <AnimatedNumber key="d" to={t.days} />, ""],
          [`${tx("earned")} · earned`, <AnimatedNumber key="e" to={t.earned} prefix="₹" />, ""],
          [`${tx("received")} · received`, <AnimatedNumber key="r" to={t.received} prefix="₹" />, "text-green-700"],
          [`${tx("owed")} · owed`, <AnimatedNumber key="o" to={t.owed} prefix="₹" />, "text-red-600"],
        ].map(([label, value, color]) => (
          <div key={label as string} className="rounded-2xl bg-white p-3 shadow">
            <p className="text-[0.7rem] uppercase tracking-wider text-gray-500">{label}</p>
            <p className={`font-serif text-3xl font-extrabold ${color}`}>{value}</p>
          </div>
        ))}
      </section>

      <Calendar
        month={month}
        statuses={statuses}
        tampered={tamperedDates}
        selected={selected}
        onSelect={setSelected}
        onMonthChange={(d) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + d, 1))}
      />

      {selected &&
        (dayEntries.length ? (
          dayEntries.map((e) =>
            e.kind === "vaada" || e.kind === "note" ? (
              <div key={e.id} className="space-y-1 rounded-3xl bg-amber-50 p-4 shadow">
                <BandBadge entry={e} />
                <p className="text-lg font-semibold">{e.note}</p>
                <p className="break-all font-mono text-xs text-gray-600">hash {e.hash.slice(0, 16)}…</p>
              </div>
            ) : (
            <EntryCard
              key={e.id}
              fields={e}
              entry={e}
              onPlay={() => void speak(readBack(e, "hi"), { server: serverVoice(providers) })}
              onPlayVoice={e.audio_sha256 ? () => void playVoice(e.id, `/audio/seed/${e.id}.webm`) : undefined}
              tamper={tampered.has(e.id) ? tampered.get(e.id) ?? "" : undefined}
              badge={<BandBadge entry={e} />}
            />
          ))
        ) : (
          <p className="rounded-2xl bg-white p-4 text-center text-gray-500 shadow">{selected} — कुछ दर्ज नहीं</p>
        ))}

      {!entries.length && (
        <p className="text-center text-gray-600">
          {tx("noEntries")} <Link href="/" className="text-sky-800 underline">{tx("speakToAdd")}</Link>
        </p>
      )}
    </main>
  );
}

function BandBadge({ entry: e }: { entry: Entry }) {
  const b = BAND_LABEL[bandOf(e.date, e.receipt?.server_time)];
  const yes = (e.corroborations ?? []).filter((c) => c.answer === "yes");
  const saathi = [...new Set(yes.map((c) => (c.reciprocal ? `${c.by} ↔︎` : c.by)))];
  return (
    <p className="flex flex-wrap gap-1 text-xs font-semibold">
      <span className={`rounded-full px-2 py-0.5 ${b.cls}`}>{b.hi} · {b.en}</span>
      {saathi.length > 0 && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-900">{saathi.join(", ")} ने पुष्टि की</span>}
      {yes.length > 0 && yes.every((c) => c.reciprocal) && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-700">↔︎ आपसी पुष्टि — कम गिनी जाती है (reciprocal, counts less)</span>}
      {e.demo && <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-800">DEMO</span>}
    </p>
  );
}
