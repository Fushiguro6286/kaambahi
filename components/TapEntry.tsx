"use client";
import { ArrowIcon, CrossIcon } from "@/components/Icons";

import { useState } from "react";
import TapKeypad from "./TapKeypad";
import { daysAgo, type Fields } from "@/lib/extract";

type NumKey = "hours" | "agreed_rate_inr" | "advance_inr";
const KEYS: { key: NumKey; icon: string; label: string; max: number }[] = [
  { key: "hours", icon: "⏱", label: "घंटे", max: 2 },
  { key: "agreed_rate_inr", icon: "₹", label: "तय रुपये", max: 5 },
  { key: "advance_inr", icon: "💵", label: "एडवांस", max: 5 },
];

interface Props {
  initial?: Fields | null;
  employers: string[];
  onSubmit: (f: Fields) => void;
  onCancel?: () => void;
}

/** Tap mode: works with no microphone and no speech API. */
export default function TapEntry({ initial, employers, onSubmit, onCancel }: Props) {
  const [active, setActive] = useState<NumKey>("hours");
  const [vals, setVals] = useState<Record<NumKey, string>>({
    hours: initial?.hours?.toString() ?? "",
    agreed_rate_inr: initial?.agreed_rate_inr?.toString() ?? "",
    advance_inr: initial?.advance_inr?.toString() ?? "",
  });
  const [date, setDate] = useState(initial?.date ?? daysAgo(0));
  const [employer, setEmployer] = useState(initial?.employer_name ?? employers[0] ?? "");
  const cur = KEYS.find((k) => k.key === active)!;
  const toNum = (s: string) => Number(s) || null; // 0 / empty = not given

  return (
    <div className="space-y-3 rounded-3xl bg-orange-50 p-4 shadow-inner">
      <p className="text-center font-bold">बटन से भरिए (Tap mode)</p>
      <div className="flex justify-center gap-2">
        {[0, 1, 2].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setDate(daysAgo(n))}
            className={`rounded-full px-4 py-2 font-semibold ${date === daysAgo(n) ? "bg-saffron text-white" : "bg-white"}`}
          >
            {["आज", "कल", "परसों"][n]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {employers.map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => setEmployer(e)}
            className={`rounded-full px-4 py-2 font-semibold ${employer === e ? "bg-saffron text-white" : "bg-white"}`}
          >
            {e}
          </button>
        ))}
        <input
          value={employer}
          onChange={(e) => setEmployer(e.target.value)}
          placeholder="मालिक का नाम"
          aria-label="मालिक का नाम (employer name)"
          className="w-40 rounded-full border px-3 py-2"
        />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((k) => (
          <button
            key={k.key}
            type="button"
            onClick={() => setActive(k.key)}
            className={`rounded-2xl p-2 text-center ${active === k.key ? "bg-saffron text-white" : "bg-white"}`}
          >
            <span className="block text-2xl" aria-hidden>{k.icon}</span>
            <span className="block text-xs">{k.label}</span>
            <span className="block text-lg font-bold">{vals[k.key] || "—"}</span>
          </button>
        ))}
      </div>
      <TapKeypad
        value={vals[active]}
        maxLength={cur.max}
        label={`${cur.icon} ${cur.label}`}
        onChange={(v) => setVals((s) => ({ ...s, [active]: v }))}
      />
      <div className="flex gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} aria-label="रद्द (cancel)" className="flex-1 rounded-2xl bg-white py-4 text-xl">
            <CrossIcon className="mx-auto h-6 w-6" />
            
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            onSubmit({
              date,
              employer_name: employer.trim() || null,
              site: initial?.site ?? null,
              hours: toNum(vals.hours),
              agreed_rate_inr: toNum(vals.agreed_rate_inr),
              advance_inr: toNum(vals.advance_inr),
              paid_inr: initial?.paid_inr ?? null,
              coworkers: initial?.coworkers ?? [],
            })
          }
          className="flex-[2] rounded-2xl bg-leaf py-4 text-xl font-bold text-white"
        >
          आगे (Next) <ArrowIcon className="ml-1 inline h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
