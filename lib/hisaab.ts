// Weekly "hisaab", total baaki, days this month and the Work Record day count.
import { RECORD_DAYS_REQUIRED, HISAAB_WINDOW_DAYS } from "./config";
import { isBelowMinimum } from "./wage";
import { matchKnownName } from "./extract";
import { localSummary, recordRows } from "./record";
import { balances, earnedOf, entriesInWindow, loggedDays, workEntries, type Entry } from "./ledger";

export interface Hisaab {
  days: number; // this week (half days count half)
  earned: number;
  kharchi: number;
  received: number;
  owed: number; // kul baaki: every employer, all time
  lowRateEmployers: string[]; // employers paying below the configured state minimum this week
}

export function weeklyHisaab(entries: Entry[], now = new Date()): Hisaab {
  const week = entriesInWindow(entries, HISAAB_WINDOW_DAYS, now);
  const low = new Set<string>();
  for (const e of week) if (isBelowMinimum(e.agreed_rate_inr)) low.add(e.employer_name ?? "Ek maalik");
  return {
    days: week.reduce((s, e) => s + (e.day_fraction ?? 1), 0),
    earned: week.reduce((s, e) => s + earnedOf(e), 0),
    kharchi: week.reduce((s, e) => s + (e.kharchi_inr ?? 0), 0),
    received: week.reduce((s, e) => s + (e.kharchi_inr ?? 0) + (e.advance_inr ?? 0) + (e.paid_inr ?? 0), 0),
    owed: totalBaaki(entries),
    lowRateEmployers: [...low],
  };
}

/** Sum of what each employer still owes (an overpaid employer does not cancel another's debt). */
export const totalBaaki = (entries: Entry[]) => balances(entries).reduce((s, b) => s + Math.max(0, b.baaki), 0);

/** Balance for one employer, matched like names in entries ("Rathod" finds "Rathore ji"). */
export function baakiFor(entries: Entry[], name: string): { employer: string; baaki: number } | null {
  const all = balances(entries);
  const hit = matchKnownName(name, all.map((b) => b.employer));
  const b = all.find((x) => x.employer === hit);
  return b ? { employer: b.employer, baaki: b.baaki } : null;
}

export function daysThisMonth(entries: Entry[], now = new Date()): number {
  const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return workEntries(entries)
    .filter((e) => e.date.startsWith(prefix))
    .reduce((s, e) => s + (e.day_fraction ?? 1), 0);
}

/** Days that count toward the 90, the same way the Work Record counts them (same day or saathi-confirmed).
 *  When nothing has a receipt yet (signing off), every logged day is shown, since none can be counted either way. */
export function proofStatus(entries: Entry[], now = new Date()) {
  const rows = recordRows(entries, new Set(), now);
  const signed = rows.some((r) => r.entry.receipt);
  const days = signed ? localSummary(rows).qualifying : loggedDays(entries, now);
  return { days, needed: Math.max(0, RECORD_DAYS_REQUIRED - days), ready: days >= RECORD_DAYS_REQUIRED };
}
