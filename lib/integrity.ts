// Re-check the ledger on every load: each entry's own hash and link, and each stored receipt against the entry.
import { brokenEntries, type Entry } from "./ledger";
import { extract, type NumericField } from "./extract";
import { formatINR } from "./numbers";
import { verifyReceipt } from "./signed";
import { receiptInput } from "./receipts";

const SHOWN: { k: NumericField; money: boolean }[] = [
  { k: "agreed_rate_inr", money: true },
  { k: "advance_inr", money: true },
  { k: "kharchi_inr", money: true },
  { k: "paid_inr", money: true },
  { k: "hours", money: false },
];

/** "₹550 → ₹750": what the sealed transcript says vs. what the row says now. */
function diffFromTranscript(e: Entry): string | null {
  const [y, m, d] = e.date.split("-").map(Number);
  const spoken = extract(e.transcript, { now: new Date(y, m - 1, d, 20) });
  for (const { k, money } of SHOWN) {
    const was = spoken[k];
    const now = e[k];
    if (was !== null && was !== undefined && now !== was) {
      const f = (v: number | null | undefined) => (v === null || v === undefined ? "—" : money ? `₹${formatINR(v)}` : `${formatINR(v)}`);
      return `${f(was)} → ${f(now)}`;
    }
  }
  return null;
}

/** id -> "old → new" (or null when the change cannot be named) for every entry that was altered. */
export async function checkIntegrity(entries: Entry[]): Promise<Map<string, string | null>> {
  const out = new Map<string, string | null>();
  for (const i of await brokenEntries(entries)) out.set(entries[i].id, diffFromTranscript(entries[i]));
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (!e.receipt || out.has(e.id)) continue;
    if (!(await verifyReceipt(receiptInput(e, i), e.receipt))) out.set(e.id, diffFromTranscript(e) ?? "रसीद मेल नहीं खाती (receipt does not match)");
  }
  return out;
}
