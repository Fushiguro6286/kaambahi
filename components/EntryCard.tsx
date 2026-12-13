"use client";

import type { Fields } from "@/lib/extract";
import type { Entry } from "@/lib/ledger";
import { formatINR } from "@/lib/numbers";
import { dateWord } from "@/lib/phrases";

interface Props {
  fields: Fields;
  entry?: Entry; // saved entry: shows transcript, hash, status
  onPlay?: () => void;
  onPlayVoice?: () => void; // the worker's own recorded voice
  badge?: React.ReactNode; // evidence band
  tamper?: string | null; // "बदला गया: old → new"
}

function Row({ label, value, missing }: { icon?: string; label: string; value: string | null; missing?: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-lg border-l-4 px-3 py-2 ${missing ? "border-saffron bg-orange-50" : "border-sky-800/70 bg-gray-50"}`}>
      <div className="min-w-0 flex-1">
        <p className="text-[0.7rem] uppercase tracking-wider text-gray-500">{label}</p>
        <p className={`truncate font-serif text-xl font-bold ${missing ? "text-saffron" : "text-ink"}`}>{value ?? "— ?"}</p>
      </div>
    </div>
  );
}

const rs = (v: number | null) => (v === null ? null : `₹${formatINR(v)}`);

export default function EntryCard({ fields: f, entry, onPlay, onPlayVoice, badge, tamper }: Props) {
  return (
    <div className={`space-y-2 rounded-3xl p-4 ${tamper !== undefined && tamper !== null ? "bg-red-50 ring-4 ring-red-500" : "bg-white"}`}>
      {tamper !== undefined && tamper !== null && <p className="font-bold text-red-700" role="alert">⚠️ बदला गया · TAMPERED{tamper ? `: ${tamper}` : ""}</p>}
      {badge}
      <div className="grid grid-cols-2 gap-2">
        <Row icon="§" label="तारीख / Date" value={`${dateWord(f.date, "hi")} · ${f.date.slice(5).split("-").reverse().join("/")}`} />
        <Row
          icon="⏱"
          label="घंटे / Hours"
          value={f.day_fraction === 0.5 ? "आधा दिन" : f.hours === null ? null : `${formatINR(f.hours)} घंटे${f.overtime_hours ? ` +${formatINR(f.overtime_hours)} OT` : ""}`}
          missing={f.hours === null && f.day_fraction !== 0.5}
        />
      </div>
      <Row icon="👤" label="मालिक / Employer" value={f.employer_name ? `${f.employer_name}${f.site ? ` · ${f.site}` : ""}` : null} />
      {f.mukadam && <Row icon="🧑‍🔧" label="मुकादम / Mukadam" value={f.mukadam} />}
      <div className="grid grid-cols-2 gap-2">
        <Row icon="₹" label="तय / Rate" value={rs(f.agreed_rate_inr)} missing={f.agreed_rate_inr === null} />
        <Row icon="🍞" label="खर्ची" value={rs(f.kharchi_inr ?? null) ?? "₹0"} />
        <Row icon="💵" label="एडवांस" value={rs(f.advance_inr) ?? "₹0"} />
        <Row icon="✅" label="मिला / Paid" value={rs(f.paid_inr) ?? "₹0"} />
      </div>
      <Row icon="👥" label="साथी / Co-workers" value={f.coworkers.length ? f.coworkers.join(", ") : "—"} />
      {entry && (
        <div className="space-y-1 border-t pt-2 text-xs text-gray-600">
          {entry.status === "incomplete" && <p className="font-semibold text-orange-600">🟠 अधूरी एंट्री (incomplete)</p>}
          {entry.status === "unparsed" && <p className="font-semibold text-orange-600">🟠 सिर्फ़ आवाज़ — भरना बाकी (voice note only, unparsed)</p>}
          {!entry.audio_sha256 && entry.v === 2 && <p>🔇 आवाज़ नहीं (no audio)</p>}
          <p>🗣 “{entry.transcript}”</p>
          <p className="break-all font-mono">🔗 {entry.hash.slice(0, 16)}… · {new Date(entry.created_at).toLocaleString("en-IN")}</p>
        </div>
      )}
      <div className="flex gap-2">
        {onPlayVoice && (
          <button type="button" onClick={onPlayVoice} className="tile tile-ink flex-1 !rounded-2xl !py-3 text-center text-base font-semibold">
            ▶ अपनी आवाज़ सुनिए
          </button>
        )}
        {onPlay && (
          <button type="button" onClick={onPlay} className="flex-1 rounded-2xl border border-sky-800/30 bg-sky-50 py-3 text-base font-semibold text-sky-800">
            🔊 सुनिए (read-back)
          </button>
        )}
      </div>
    </div>
  );
}
