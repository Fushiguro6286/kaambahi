"use client";

import type { Fields } from "@/lib/extract";
import { formatINR } from "@/lib/numbers";
import type { Slot } from "@/lib/phrases";

const rs = (v: number | null | undefined) => (v ? `₹${formatINR(v)}` : null);

/** Live slot chips: they light up as the worker speaks, and the one being read back is outlined. */
export default function SlotChips({ fields, active }: { fields: Fields | null; active?: Slot | null }) {
  const f = fields;
  const chips: { slot: Slot | "site"; icon: string; label: string; value: string | null }[] = [
    { slot: "date", icon: "📅", label: "तारीख", value: f ? f.date.slice(5).split("-").reverse().join("/") : null },
    { slot: "employer", icon: "👤", label: "मालिक", value: f?.employer_name ?? null },
    { slot: "site", icon: "🏗", label: "साइट", value: f?.site ?? null },
    { slot: "hours", icon: "⏱", label: "घंटे", value: f ? (f.day_fraction === 0.5 ? "आधा दिन" : f.hours !== null ? `${formatINR(f.hours)}` : null) : null },
    { slot: "rate", icon: "₹", label: "रेट", value: rs(f?.agreed_rate_inr) },
    { slot: "kharchi", icon: "🍞", label: "खर्ची", value: rs(f?.kharchi_inr) },
    { slot: "advance", icon: "💵", label: "एडवांस", value: rs(f?.advance_inr) },
    { slot: "paid", icon: "✅", label: "मिला", value: rs(f?.paid_inr) },
    { slot: "coworkers", icon: "👥", label: "साथी", value: f?.coworkers.length ? f.coworkers.join(", ") : null },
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
