"use client";

import type { DayStatus } from "@/lib/ledger";
import { isoDate } from "@/lib/extract";
import { MONTHS as I_MONTHS, WEEKDAYS as I_WEEKDAYS, useLocale, useT } from "@/lib/i18n";

const COLORS: Record<DayStatus, string> = {
  paid: "day-paid",
  owed: "day-owed",
  incomplete: "day-incomplete",
  none: "day-none",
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
  const [loc] = useLocale();
  const tx = useT();
  const y = month.getFullYear();
  const m = month.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const today = isoDate(new Date());
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => isoDate(new Date(y, m, i + 1)))];

  return (
    <div className="rounded-3xl bg-white p-4">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => onMonthChange(-1)} className="grid h-11 w-11 place-items-center rounded-full border border-gray-200 bg-gray-50 text-2xl text-sky-800" aria-label="पिछला महीना (previous month)">‹</button>
        <p className="font-serif text-xl font-bold text-ink">{I_MONTHS[loc][m]} <span className="text-gray-500">{y}</span></p>
        <button type="button" onClick={() => onMonthChange(1)} className="grid h-11 w-11 place-items-center rounded-full border border-gray-200 bg-gray-50 text-2xl text-sky-800" aria-label="अगला महीना (next month)">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {I_WEEKDAYS[loc].map((w) => <div key={w} className="text-xs text-gray-500">{w}</div>)}
        {cells.map((d, i) =>
          d ? (
            <button
              key={d}
              type="button"
              onClick={() => onSelect(d)}
              aria-label={`${d} ${tampered?.has(d) ? "tampered" : statuses.get(d) ?? "none"}`}
              className={`day-cell aspect-square text-sm font-semibold ${tampered?.has(d) ? "animate-pulse bg-red-700 text-white" : COLORS[statuses.get(d) ?? "none"]} ${selected === d ? "ring-4 ring-sky-300" : ""} ${d === today ? "outline outline-2 outline-offset-2 outline-sky-800" : ""}`}
            >
              {tampered?.has(d) ? "!" : ""}{Number(d.slice(8))}
            </button>
          ) : (
            <div key={`x${i}`} />
          ),
        )}
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-3 text-xs">
        <span><span className="inline-block h-3 w-3 rounded-sm bg-green-600" /> {tx("lgPaid")}</span>
        <span><span className="inline-block h-3 w-3 rounded-sm bg-red-500" /> {tx("lgOwed")}</span>
        <span><span className="inline-block h-3 w-3 rounded-sm bg-amber-400" /> {tx("lgIncomplete")}</span>
        <span><span className="inline-block h-3 w-3 rounded-sm border border-dashed border-gray-400" /> {tx("lgNone")}</span>
        {!!tampered?.size && <span className="font-bold text-red-700"><span className="inline-block h-3 w-3 rounded bg-red-700" /> {tx("lgTampered")}</span>}
      </div>
    </div>
  );
}
