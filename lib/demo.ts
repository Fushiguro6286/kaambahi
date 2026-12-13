// Demo-only helpers (localhost hotkeys). Never used for real data.
import { loadEntries, saveEntries, workEntries } from "./ledger";

export const isLocalhost = () => typeof location !== "undefined" && ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

/** Tell every open page that the ledger changed. */
export const announceChange = () => window.dispatchEvent(new Event("kaambahi:changed"));

/** T: edit day 47's rate WITHOUT re-hashing, so the ledger can show the tamper check catching it. */
export function tamperDay47(): boolean {
  const all = loadEntries();
  const dates = [...new Set(workEntries(all).map((e) => e.date))].sort();
  const target = dates[46];
  const e = all.find((x) => x.date === target && (x.kind ?? "work") === "work");
  if (!e) return false;
  e.agreed_rate_inr = (e.agreed_rate_inr ?? 0) + 200;
  saveEntries(all);
  announceChange();
  return true;
}
