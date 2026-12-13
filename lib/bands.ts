// Evidence bands: how soon after the work day the server signed a receipt.
// same_day: by 11:00 IST next morning · late: within 3 days · backfilled: later · pending: no receipt yet.
// Only same-day and saathi-confirmed days count toward 90. Backfilled days are listed separately, not counted.

export type Band = "same_day" | "late" | "backfilled" | "pending";
export const BANDS: Band[] = ["same_day", "late", "backfilled", "pending"];

const IST_MS = 5.5 * 3600_000;
const DAY = 86_400_000;

/** UTC ms of 00:00 IST on a YYYY-MM-DD work date. */
function istMidnight(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) - IST_MS;
}

export function bandOf(workDate: string, serverTime: string | null | undefined): Band {
  if (!serverTime) return "pending";
  const t = Date.parse(serverTime);
  if (!Number.isFinite(t)) return "pending";
  const start = istMidnight(workDate);
  if (t <= start + DAY + 11 * 3600_000) return "same_day";
  if (t < start + 4 * DAY) return "late";
  return "backfilled";
}

/** "2026-12-13" for an instant, in IST. */
export const istDate = (t: number | Date) => new Date((typeof t === "number" ? t : t.getTime()) + IST_MS).toISOString().slice(0, 10);

export const BAND_LABEL: Record<Band, { hi: string; en: string; cls: string }> = {
  same_day: { hi: "उसी दिन", en: "Same day", cls: "bg-green-100 text-green-900" },
  late: { hi: "देर से", en: "Late (≤3 days)", cls: "bg-yellow-100 text-yellow-900" },
  backfilled: { hi: "बाद में लिखा", en: "Backfilled", cls: "bg-gray-200 text-gray-700" },
  pending: { hi: "रसीद बाकी", en: "Receipt pending", cls: "bg-orange-100 text-orange-900" },
};

export interface DayEvidence {
  date: string;
  band: Band;
  saathi: boolean; // confirmed by a co-worker (non-reciprocal)
  saathiReciprocal?: boolean; // only a reciprocal A<->B confirmation: shown, but does not make the day count
}

export interface DaySummary {
  days_by_band: Record<Band, number>;
  saathi_confirmed: number;
  qualifying: number;
  backfilled_dates: string[];
}

/** One row per date: the best band of that date's entries. */
export function summarizeDays(days: DayEvidence[]): DaySummary {
  const rank: Record<Band, number> = { same_day: 3, late: 2, backfilled: 1, pending: 0 };
  const byDate = new Map<string, DayEvidence>();
  for (const d of days) {
    const prev = byDate.get(d.date);
    if (!prev) byDate.set(d.date, { ...d });
    else byDate.set(d.date, { date: d.date, band: rank[d.band] > rank[prev.band] ? d.band : prev.band, saathi: prev.saathi || d.saathi });
  }
  const out: DaySummary = { days_by_band: { same_day: 0, late: 0, backfilled: 0, pending: 0 }, saathi_confirmed: 0, qualifying: 0, backfilled_dates: [] };
  for (const d of [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))) {
    out.days_by_band[d.band]++;
    if (d.saathi) out.saathi_confirmed++;
    if (d.band === "same_day" || d.saathi) out.qualifying++;
    else if (d.band === "backfilled") out.backfilled_dates.push(d.date);
  }
  return out;
}
