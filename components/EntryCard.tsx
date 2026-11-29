"use client";

import type { Fields } from "@/lib/extract";
import type { Entry } from "@/lib/ledger";
import { formatINR } from "@/lib/numbers";
import { dateWord } from "@/lib/phrases";

interface Props {
  fields: Fields;
  entry?: Entry; // saved entry: shows transcript, hash, status
  onPlay?: () => void;
}

function Row({ icon, label, value, missing }: { icon: string; label: string; value: string | null; missing?: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-xl px-3 py-2 ${missing ? "bg-orange-50" : "bg-gray-50"}`}>
      <span className="text-3xl" aria-hidden>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-gray-500">{label}</p>
        <p className={`truncate text-xl font-bold ${missing ? "text-orange-600" : ""}`}>{value ?? "— ?"}</p>
      </div>
    </div>
  );
}

const rs = (v: number | null) => (v === null ? null : `₹${formatINR(v)}`);

export default function EntryCard({ fields: f, entry, onPlay }: Props) {
  return (
    <div className="space-y-2 rounded-3xl bg-white p-4 shadow-lg">
      <div className="grid grid-cols-2 gap-2">
        <Row icon="📅" label="तारीख / Date" value={`${dateWord(f.date, "hi")} · ${f.date.slice(5).split("-").reverse().join("/")}`} />
        <Row icon="⏱" label="घंटे / Hours" value={f.hours === null ? null : `${formatINR(f.hours)} घंटे`} missing={f.hours === null} />
      </div>
      <Row icon="👤" label="मालिक / Employer" value={f.employer_name ? `${f.employer_name}${f.site ? ` · ${f.site}` : ""}` : null} />
      <div className="grid grid-cols-3 gap-2">
        <Row icon="₹" label="तय / Rate" value={rs(f.agreed_rate_inr)} missing={f.agreed_rate_inr === null} />
        <Row icon="💵" label="एडवांस" value={rs(f.advance_inr) ?? "₹0"} />
        <Row icon="✅" label="मिला / Paid" value={rs(f.paid_inr) ?? "₹0"} />
      </div>
      <Row icon="👥" label="साथी / Co-workers" value={f.coworkers.length ? f.coworkers.join(", ") : "—"} />
      {entry && (
        <div className="space-y-1 border-t pt-2 text-xs text-gray-600">
          {entry.status === "incomplete" && <p className="font-semibold text-orange-600">🟠 अधूरी एंट्री (incomplete)</p>}
          <p>🗣 “{entry.transcript}”</p>
          <p className="break-all font-mono">🔗 {entry.hash.slice(0, 16)}… · {new Date(entry.created_at).toLocaleString("en-IN")}</p>
        </div>
      )}
      {onPlay && (
        <button type="button" onClick={onPlay} className="w-full rounded-2xl bg-sky-100 py-3 text-lg font-semibold text-sky-900">
          🔊 सुनिए (Play read-back)
        </button>
      )}
    </div>
  );
}
