"use client";

import type { Fields } from "@/lib/extract";
import { formatINR } from "@/lib/numbers";
import { useT } from "@/lib/i18n";
import type { Slot } from "@/lib/phrases";

const rs = (v: number | null | undefined) => (v ? `₹${formatINR(v)}` : null);

/** Live slot chips: they light up as the worker speaks, and the one being read back is outlined. */
export default function SlotChips({ fields, active }: { fields: Fields | null; active?: Slot | null }) {
  const f = fields;
  const tx = useT();
  const chips: { slot: Slot | "site"; icon: string; label: string; value: string | null }[] = [
    { slot: "date", icon: "📅", label: tx("sDate"), value: f ? f.date.slice(5).split("-").reverse().join("/") : null },
    { slot: "employer", icon: "👤", label: tx("sEmployer"), value: f?.employer_name ?? null },
    { slot: "site", icon: "🏗", label: tx("sSite"), value: f?.site ?? null },
    { slot: "hours", icon: "⏱", label: tx("sHours"), value: f ? (f.day_fraction === 0.5 ? tx("halfDay") : f.hours !== null ? `${formatINR(f.hours)}` : null) : null },
    { slot: "rate", icon: "₹", label: tx("sRate"), value: rs(f?.agreed_rate_inr) },
    { slot: "kharchi", icon: "🍞", label: tx("sKharchi"), value: rs(f?.kharchi_inr) },
    { slot: "advance", icon: "💵", label: tx("sAdvance"), value: rs(f?.advance_inr) },
    { slot: "paid", icon: "✅", label: tx("sPaid"), value: rs(f?.paid_inr) },
    { slot: "coworkers", icon: "👥", label: tx("sCoworkers"), value: f?.coworkers.length ? f.coworkers.join(", ") : null },
  ];
  return (
    <ul className="flex flex-wrap justify-center gap-1.5" aria-label="समझी गई बातें (understood so far)">
      {chips.map((c) => (
        <li
          key={c.slot}
          className={`rounded-md border px-2.5 py-1 font-serif text-sm transition-all duration-300 ${c.value ? "-rotate-1 border-green-700/40 bg-green-100 font-bold text-green-900 shadow-[0_2px_0_rgba(47,107,79,.35)]" : "border-dashed border-gray-300 text-gray-400"} ${
            active === c.slot ? "scale-110 ring-2 ring-sky-600" : ""
          }`}
        >
          {c.value ?? c.label}
        </li>
      ))}
    </ul>
  );
}
