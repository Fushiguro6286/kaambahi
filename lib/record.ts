// Work Record (काम का रिकॉर्ड) on the device: which days go in, the request the server signs, and what is read aloud.
import { RECORD_WINDOW_DAYS } from "./config";
import { bandOf, summarizeDays, type Band, type DaySummary } from "./bands";
import { daysAgo } from "./extract";
import { workEntries, type Entry, type Worker } from "./ledger";
import { receiptInput } from "./receipts";
import { STATE_WAGE } from "./wage";
import type { Line } from "./phrases";

export const RECORD_WATERMARK = {
  hi: "काम का रिकॉर्ड · मज़दूर का ख़ुद दर्ज किया सबूत, जिसे पंजीकृत यूनियन या मालिक जाँचकर हस्ताक्षर करें। यह सरकारी प्रमाणपत्र नहीं है।",
  en: "Work Record — worker-recorded evidence for a registered union or employer to check and sign. Not a government certificate.",
};

/** "Sunil Kumar" -> "Su*** Ku***" */
export function maskName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((w) => [...w].slice(0, 2).join("") + "***")
    .join(" ");
}

export interface RecordRow {
  entry: Entry;
  band: Band;
  saathi: string[]; // names of co-workers who confirmed (yes)
  reciprocal: boolean;
}

/** Live work days in the last 12 months, oldest first, excluding unparsed and tampered rows. */
export function recordRows(entries: Entry[], tampered: Set<string>, now = new Date()): RecordRow[] {
  const from = daysAgo(RECORD_WINDOW_DAYS - 1, now);
  return workEntries(entries)
    .filter((e) => e.date >= from && !tampered.has(e.id))
    .sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at))
    .map((entry) => {
      const yes = (entry.corroborations ?? []).filter((c) => c.answer === "yes");
      return { entry, band: bandOf(entry.date, entry.receipt?.server_time), saathi: yes.filter((c) => !c.reciprocal).map((c) => c.by), reciprocal: yes.some((c) => c.reciprocal) };
    });
}

export const localSummary = (rows: RecordRow[]): DaySummary =>
  summarizeDays(rows.map((r) => ({ date: r.entry.date, band: r.band, saathi: r.saathi.length > 0, saathiReciprocal: r.reciprocal })));

/** The request /api/record/sign recomputes and signs. No wages or employer names leave the phone. */
export function recordRequest(worker: Worker, entries: Entry[], rows: RecordRow[], id: string) {
  const head = entries.length ? entries[entries.length - 1].hash : "0".repeat(64);
  return {
    id,
    worker_masked: maskName(worker.name),
    trade: worker.trade,
    state: STATE_WAGE.state,
    chain_head: head,
    demo: !!worker.demo || rows.some((r) => r.entry.demo),
    days: rows.map((r) => ({
      ...receiptInput(r.entry, entries.indexOf(r.entry)),
      receipt: r.entry.receipt ?? null,
      saathi: (r.entry.corroborations ?? []).filter((c) => c.payload && c.sig).map((c) => ({ payload: c.payload, key_id: c.key_id, sig: c.sig })),
    })),
  };
}

/** "Record sunao": three short lines at most. */
export function recordSpeech(s: DaySummary, employers: string[]): Line[] {
  const lines: Line[] = [
    {
      hi: `आपके ${s.qualifying} दिन गिने गए: ${s.days_by_band.same_day} उसी दिन दर्ज, ${s.saathi_confirmed} साथी की पुष्टि।`,
      en: `${s.qualifying} days count: ${s.days_by_band.same_day} recorded the same day, ${s.saathi_confirmed} confirmed by a co-worker.`,
    },
  ];
  if (s.backfilled_dates.length)
    lines.push({ hi: `${s.backfilled_dates.length} दिन बाद में लिखे, वे गिने नहीं गए।`, en: `${s.backfilled_dates.length} days were written later and are not counted.` });
  if (employers.length) lines.push({ hi: `काम: ${employers.slice(0, 3).join(", ")}।`, en: `Work at: ${employers.slice(0, 3).join(", ")}.` });
  return lines.slice(0, 3);
}
