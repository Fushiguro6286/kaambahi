"use client";

import type { DayStatus } from "@/lib/ledger";
import { isoDate } from "@/lib/extract";

const COLORS: Record<DayStatus, string> = {
  paid: "bg-green-500 text-white",
  owed: "bg-red-500 text-white",
  incomplete: "bg-orange-400 text-white",
  none: "bg-gray-100 text-gray-500",
};
const WEEKDAYS = ["सो", "मं", "बु", "गु", "शु", "श", "र"]; // Monday first
const MONTHS = ["जनवरी", "फरवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];

interface Props {
  month: Date; // any day in the month to show
  statuses: Map<string, DayStatus>;
  tampered?: Set<string>; // dates with an altered entry: always red, whatever else is true
  selected: string | null;
  onSelect: (date: string) => void;
  onMonthChange: (delta: number) => void;
}

export default function Calendar({ month, statuses, tampered, selected, onSelect, onMonthChange }: Props) {
  const y = month.getFullYear();
  const m = month.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const today = isoDate(new Date());
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => isoDate(new Date(y, m, i + 1)))];

  return (
    <div className="rounded-3xl bg-white p-3 shadow">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => onMonthChange(-1)} className="h-12 w-12 rounded-full bg-gray-100 text-2xl" aria-label="पिछला महीना (previous month)">‹</button>
        <p className="text-lg font-bold">{MONTHS[m]} {y}</p>
        <button type="button" onClick={() => onMonthChange(1)} className="h-12 w-12 rounded-full bg-gray-100 text-2xl" aria-label="अगला महीना (next month)">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((w) => <div key={w} className="text-xs text-gray-500">{w}</div>)}
        {cells.map((d, i) =>
          d ? (
            <button
              key={d}
              type="button"
              onClick={() => onSelect(d)}
              aria-label={`${d} ${tampered?.has(d) ? "tampered" : statuses.get(d) ?? "none"}`}
              className={`aspect-square rounded-xl text-sm font-semibold ${tampered?.has(d) ? "animate-pulse bg-red-700 text-white" : COLORS[statuses.get(d) ?? "none"]} ${selected === d ? "ring-4 ring-sky-400" : ""} ${d === today ? "underline decoration-2" : ""}`}
            >
              {tampered?.has(d) ? "⚠" : ""}{Number(d.slice(8))}
            </button>
          ) : (
            <div key={`x${i}`} />
          ),
        )}
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-3 text-xs">
        <span><span className="inline-block h-3 w-3 rounded bg-green-500" /> पूरा मिला</span>
        <span><span className="inline-block h-3 w-3 rounded bg-red-500" /> बाकी है</span>
        <span><span className="inline-block h-3 w-3 rounded bg-orange-400" /> अधूरा</span>
        <span><span className="inline-block h-3 w-3 rounded bg-gray-200" /> दर्ज नहीं</span>
        {!!tampered?.size && <span className="font-bold text-red-700"><span className="inline-block h-3 w-3 rounded bg-red-700" /> ⚠ बदला गया</span>}
      </div>
    </div>
  );
}
