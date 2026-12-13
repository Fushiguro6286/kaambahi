// Weekly "hisaab" (earned / received / owed) and 90-day proof status.
import { RECORD_DAYS_REQUIRED, HISAAB_WINDOW_DAYS } from "./config";
import { isBelowMinimum } from "./wage";
import { entriesInWindow, loggedDays, type Entry } from "./ledger";

export interface Hisaab {
  days: number;
  earned: number;
  received: number;
  owed: number;
  lowRateEmployers: string[]; // employers paying below the configured state minimum this week
}

export function weeklyHisaab(entries: Entry[], now = new Date()): Hisaab {
  const week = entriesInWindow(entries, HISAAB_WINDOW_DAYS, now);
  const earned = week.reduce((s, e) => s + (e.agreed_rate_inr ?? 0), 0);
  const received = week.reduce((s, e) => s + (e.advance_inr ?? 0) + (e.paid_inr ?? 0), 0);
  const low = new Set<string>();
  for (const e of week) if (isBelowMinimum(e.agreed_rate_inr)) low.add(e.employer_name ?? "Ek maalik");
  return {
    days: new Set(week.map((e) => e.date)).size,
    earned,
    received,
    owed: Math.max(0, earned - received),
    lowRateEmployers: [...low],
  };
}

export function proofStatus(entries: Entry[], now = new Date()) {
  const days = loggedDays(entries, now);
  return { days, needed: Math.max(0, RECORD_DAYS_REQUIRED - days), ready: days >= RECORD_DAYS_REQUIRED };
}
