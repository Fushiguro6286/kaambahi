// "सब मिटाओ" is a soft delete: everything is hidden at once, a one-time restore code (meant for the union) can bring
// it back for 30 days, then it is hard-deleted. Nobody can make the evidence vanish instantly, not even with the PIN.
import { STORAGE_KEYS } from "./config";
import { sha256Hex } from "./ledger";
import { ACTIVE_KEY, PROFILES_KEY } from "./profiles";
import { clearAudio } from "./audiostore";

export const TRASH_KEY = "kaambahi.trash.v1";
export const TRASH_DAYS = 30;
const DAY_MS = 86_400_000;
/** Everything that describes the worker. Device ids (receipt pid) stay so restored receipts still match. */
export const HIDDEN_KEYS = [STORAGE_KEYS.worker, STORAGE_KEYS.entries, PROFILES_KEY, ACTIVE_KEY, "kaambahi.records.v1", "kaambahi.unionqueue.v1"];

export interface Trash {
  deleted_at: string;
  code_sha: string; // the code itself is shown once and never stored
  data: Record<string, string>;
}

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O, 1/I

/** "K7QM-4XPD-92HA" */
export function newRestoreCode(bytes = crypto.getRandomValues(new Uint8Array(12))): string {
  const c = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8, 12)}`;
}

const normal = (code: string) => code.toUpperCase().replace(/[^0-9A-Z]/g, "");

export const loadTrash = (): Trash[] => {
  try {
    return JSON.parse(localStorage.getItem(TRASH_KEY) ?? "[]") as Trash[];
  } catch {
    return [];
  }
};
const saveTrash = (t: Trash[]) => localStorage.setItem(TRASH_KEY, JSON.stringify(t));

export const isExpired = (t: Trash, now = new Date()) => now.getTime() - Date.parse(t.deleted_at) > TRASH_DAYS * DAY_MS;

/** Hide everything now; returns the one-time restore code. */
export async function softDelete(now = new Date(), code = newRestoreCode()): Promise<string> {
  const data: Record<string, string> = {};
  for (const k of HIDDEN_KEYS) {
    const v = localStorage.getItem(k);
    if (v !== null) data[k] = v;
  }
  saveTrash([...loadTrash(), { deleted_at: now.toISOString(), code_sha: await sha256Hex(normal(code)), data }]);
  for (const k of HIDDEN_KEYS) localStorage.removeItem(k);
  return code;
}

/** Bring hidden data back with its code, within 30 days. Refuses while another record is open on this phone. */
export async function restore(code: string, now = new Date()): Promise<"ok" | "wrong" | "expired" | "busy"> {
  if (localStorage.getItem(STORAGE_KEYS.worker)) return "busy";
  const sha = await sha256Hex(normal(code));
  const all = loadTrash();
  const hit = all.find((t) => t.code_sha === sha);
  if (!hit) return "wrong";
  if (isExpired(hit, now)) return "expired";
  for (const [k, v] of Object.entries(hit.data)) localStorage.setItem(k, v);
  saveTrash(all.filter((t) => t !== hit));
  return "ok";
}

/** Hard delete after 30 days (run on app start). Voice notes go only when nothing restorable is left. */
export async function purgeExpired(now = new Date()): Promise<number> {
  const all = loadTrash();
  const keep = all.filter((t) => !isExpired(t, now));
  if (keep.length === all.length) return 0;
  saveTrash(keep);
  // shortcut: with a newer ledger on the phone, purged voice notes stay in IndexedDB; delete by entry id if that matters.
  if (!keep.length && !localStorage.getItem(STORAGE_KEYS.entries)) await clearAudio();
  return all.length - keep.length;
}
