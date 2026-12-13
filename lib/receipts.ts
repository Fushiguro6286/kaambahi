// Client side of receipts: a random device id, a request after every confirmed save, and a retry queue.
// Saving never waits for the network; a missing receipt just shows "receipt pending" until one arrives.
import { b64urlEncode } from "./canonical";
import { loadEntries, patchEntry, type Entry, type Receipt } from "./ledger";

const PID_KEY = "kaambahi.pid.v1";

/** Random id per profile, kept on the device. The server never learns who it is. */
export function workerPid(profileId = "p1"): string {
  try {
    const all = JSON.parse(localStorage.getItem(PID_KEY) ?? "{}") as Record<string, string>;
    if (all[profileId]) return all[profileId];
    all[profileId] = "kb_" + b64urlEncode(crypto.getRandomValues(new Uint8Array(12)));
    localStorage.setItem(PID_KEY, JSON.stringify(all));
    return all[profileId];
  } catch {
    return "kb_unsaved_device";
  }
}

export function receiptInput(e: Entry, seq: number) {
  return { worker_pid: workerPid(e.profile_id), seq: e.seq ?? seq, entry_hash: e.hash, prev_hash: e.prev_hash, audio_sha256: e.audio_sha256 ?? null, work_date: e.date };
}

export async function requestReceipt(e: Entry, seq: number, demo?: { server_time: string }): Promise<Receipt | null> {
  try {
    const r = await fetch("/api/receipt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...receiptInput(e, seq), ...(demo ? { demo: true, server_time: demo.server_time } : {}) }),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return null;
    const receipt = (await r.json()) as Receipt;
    patchEntry(e.id, { receipt });
    return receipt;
  } catch {
    return null;
  }
}

let flushing = false;

/** Retry every entry still waiting for a receipt. Returns how many are still pending. */
export async function flushPending(): Promise<number> {
  if (flushing) return -1;
  flushing = true;
  try {
    const all = loadEntries();
    let pending = 0;
    for (let i = 0; i < all.length; i++) {
      const e = all[i];
      if (e.receipt) continue;
      if (!(await requestReceipt(e, i))) pending++;
    }
    return pending;
  } finally {
    flushing = false;
  }
}
